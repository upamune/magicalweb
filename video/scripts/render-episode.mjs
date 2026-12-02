import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
	renderFingerprint,
	validatePreparedVideo,
} from "./lib/episode-video.mjs";

// フル尺（Episode）を CHUNK フレームずつ分割レンダリングして ffmpeg で結合する。
// 一発レンダリングだと Chrome のタブがフレーム数に比例して肥大し数千フレームで落ちる（Target closed）ため。
// チャンクごとに headless Chrome を殺して、次のチャンクは新しいブラウザで始める。
// 途中で落ちても、出来上がったチャンクは再利用されるので同じコマンドで再開できる。
//
// 実写区間の無い回は、タイトルを描かない土台（EpisodeBase）と透明背景のタイトル層（EpisodeTitle）を
// 別々に描いて ffmpeg で重ねる。土台のキャッシュはタイトル・話数・日付に左右されないので、
// タイトルだけ変えたときは数秒のタイトル層と重ね直し（数分）で済む。
//
//   bun scripts/render-episode.mjs 278 [--concurrency 4] [--chunk 2000]

const videoDir = path.resolve(import.meta.dirname, "..");
const argv = process.argv.slice(2);
const opt = (name, fallback) => {
	const i = argv.indexOf(name);
	return i === -1 ? fallback : argv.splice(i, 2)[1];
};
const concurrency = opt("--concurrency", "4");
const chunk = Number(opt("--chunk", "2000"));
const number = Number(argv[0]);
if (!number) {
	console.error(
		"Usage: bun scripts/render-episode.mjs <episode-number> [--concurrency 4] [--chunk 2000]",
	);
	process.exit(1);
}

const propsPath = path.join(videoDir, "src", "data", "episode.json");
const { data } = JSON.parse(fs.readFileSync(propsPath, "utf8"));
if (data.episode.number !== number) {
	throw new Error(
		`episode.json is for #${data.episode.number}; run build-episode.mjs ${number} first`,
	);
}
if (!Number.isInteger(chunk) || chunk <= 0)
	throw new Error("--chunk must be a positive integer");
if (!Number.isInteger(Number(concurrency)) || Number(concurrency) <= 0)
	throw new Error("--concurrency must be a positive integer");
validatePreparedVideo(data, path.join(videoDir, "public"));

// 実写区間はタイトル層を出さない区間を挟み、商品スライドの回はタイトル層を使わないので、重ね合わせは音声だけの回に限る
const layered = !data.videoSegments?.length && !data.deck;
// 上段のタイトルは最初の発話から 4 + 12 フレームでポップインし終わる。余裕を見てそこまで描き、以降は最後の1枚を出し続ける
const TITLE_SETTLE_FRAMES = 24;

const composition = layered ? "EpisodeBase" : "Episode";
const baseOptions = {
	chunk,
	concurrency,
	composition,
	...(layered ? { layer: "base" } : {}),
};
const fingerprint = renderFingerprint(videoDir, propsPath, baseOptions);
const totalFrames = Math.ceil(data.durationSec * data.fps);
const chunkDir = path.join(
	videoDir,
	"out",
	`episode-${number}-chunks`,
	fingerprint,
);
fs.mkdirSync(chunkDir, { recursive: true });

function killChrome() {
	try {
		execFileSync("pkill", ["-9", "-f", "chrome-headless-shell"]);
	} catch {}
}

const parts = [];
for (let start = 0; start < totalFrames; start += chunk) {
	const end = Math.min(totalFrames - 1, start + chunk - 1);
	const file = path.join(chunkDir, `${String(start).padStart(6, "0")}.mp4`);
	parts.push(file);
	if (fs.existsSync(file)) {
		console.error(`skip ${path.basename(file)} (exists)`);
		continue;
	}
	console.error(`render frames ${start}-${end} / ${totalFrames}`);
	const tmp = `${file}.tmp.mp4`;
	execFileSync(
		"bunx",
		[
			"remotion",
			"render",
			"src/index.ts",
			composition,
			tmp,
			`--props=${propsPath}`,
			`--frames=${start}-${end}`,
			`--concurrency=${concurrency}`,
			"--muted",
		],
		{ cwd: videoDir, stdio: "inherit" },
	);
	fs.renameSync(tmp, file);
	killChrome();
}

if (renderFingerprint(videoDir, propsPath, baseOptions) !== fingerprint) {
	fs.rmSync(chunkDir, { recursive: true, force: true });
	throw new Error(
		"Render inputs changed while rendering; discarded inconsistent chunks. Run again with fixed inputs.",
	);
}

function renderTitleLayer() {
	const firstSpeech = Math.round((data.pages[0]?.start ?? 0) * data.fps);
	const last = Math.min(totalFrames - 1, firstSpeech + TITLE_SETTLE_FRAMES);
	const key = renderFingerprint(videoDir, propsPath, { layer: "title", last });
	const dir = path.join(videoDir, "out", `episode-${number}-title`, key);
	// 連番の桁数は Remotion が総フレーム数から決めるので、ffmpeg には glob で渡す
	const pattern = path.join(dir, "*.png");
	if (fs.existsSync(path.join(dir, "done"))) {
		console.error("skip title layer (exists)");
		return pattern;
	}
	fs.rmSync(dir, { recursive: true, force: true });
	console.error(`render title layer 0-${last}`);
	execFileSync(
		"bunx",
		[
			"remotion",
			"render",
			"src/index.ts",
			"EpisodeTitle",
			// 絶対パスだと途中の「github.com」を拡張子と見なして連番の出力先にできない
			path.relative(videoDir, dir),
			"--sequence",
			"--image-format=png",
			"--image-sequence-pattern=[frame].[ext]",
			`--props=${propsPath}`,
			`--frames=0-${last}`,
			`--concurrency=${concurrency}`,
		],
		{ cwd: videoDir, stdio: "inherit" },
	);
	killChrome();
	fs.writeFileSync(path.join(dir, "done"), "");
	return pattern;
}

const titlePattern = layered ? renderTitleLayer() : null;
const listPath = path.join(chunkDir, "concat.txt");
fs.writeFileSync(
	listPath,
	parts.map((p) => `file '${path.basename(p)}'\n`).join(""),
);
const out = path.join(videoDir, "out", `magicalfm-${number}-episode.mp4`);
const audio = path.join(videoDir, "public", data.audioFile);
// チャンクは Remotion の既定どおりフルレンジ BT.601（yuvj420p）。タイトル層の PNG を同じ色空間の YUV にして重ねる
// （RGB に戻して重ねるより約2倍速く、全部入りのレンダリングとの差も小さかった）
const videoArgs = titlePattern
	? [
			"-framerate",
			String(data.fps),
			"-pattern_type",
			"glob",
			"-i",
			titlePattern,
			"-i",
			audio,
			"-filter_complex",
			"[1:v]scale=out_range=full:out_color_matrix=bt601,format=yuva420p[t];[0:v][t]overlay=format=yuv420:eof_action=repeat,format=yuvj420p[v]",
			"-map",
			"[v]",
			"-map",
			"2:a:0",
			"-c:v",
			"libx264",
			"-preset",
			"veryfast",
			"-crf",
			"16",
			"-colorspace",
			"bt470bg",
			"-color_range",
			"pc",
		]
	: ["-i", audio, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy"];
execFileSync(
	"ffmpeg",
	[
		"-v",
		"error",
		"-y",
		"-f",
		"concat",
		"-safe",
		"0",
		"-i",
		listPath,
		...videoArgs,
		"-c:a",
		"aac",
		"-b:a",
		"192k",
		"-t",
		String(data.durationSec),
		"-movflags",
		"+faststart",
		out,
	],
	{
		stdio: "inherit",
	},
);
console.error(`wrote ${out}`);

// Spotify / YouTube のアップロードで要求されるサムネイル（16:9）も一緒に書き出す
const thumb = path.join(videoDir, "out", `magicalfm-${number}-thumbnail.png`);
execFileSync(
	"bun",
	["scripts/generate-og.jsx", "--thumbnail", String(number)],
	{
		cwd: path.resolve(videoDir, ".."),
		stdio: "inherit",
	},
);
console.error(`wrote ${thumb}`);
