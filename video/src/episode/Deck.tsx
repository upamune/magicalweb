import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { HOSTS } from "../Clip";
import { BODY, DISPLAY, HEAVY } from "../fonts";
import { C } from "../tokens";
import type { DeckItem, DeckTag, EpisodeData, EpisodeDeck } from "../types";
import { EpisodeCaption, findCaptionPage } from "./EpisodeCaption";
import { EpisodeSpeakerBar } from "./EpisodeSpeakerBar";

// 買ったもの回のスライド（#297 の HTML デッキと同じ関西ポップの組み）。下 260px はテロップの帯として空ける
const SIDE = 150;
const ITEM_COLORS = [C.lime, C.sky, C.candy, C.sun, C.tangerine, C.lilac];
const OWNER_COLORS = { michiru: C.sky, upamune: C.tangerine } as const;
const SHADOW = (n: number) => `${n}px ${n}px 0 ${C.ink}`;
const yen = (n: number) => n.toLocaleString("ja-JP");

function Dotted({ color, children }: { color: string; children: ReactNode }) {
	return (
		<AbsoluteFill
			style={{
				backgroundColor: color,
				backgroundImage: "radial-gradient(#1D1A2E1F 3px, transparent 3.4px)",
				backgroundSize: "28px 28px",
			}}
		>
			{children}
		</AbsoluteFill>
	);
}

function Chip({
	children,
	bg = "white",
	style,
}: { children: ReactNode; bg?: string; style?: CSSProperties }) {
	return (
		<span
			style={{
				display: "inline-flex",
				alignItems: "center",
				border: `4px solid ${C.ink}`,
				backgroundColor: bg,
				borderRadius: 999,
				boxShadow: SHADOW(3),
				padding: "6px 26px",
				fontFamily: BODY,
				fontWeight: 700,
				fontSize: 32,
				color: C.ink,
				whiteSpace: "nowrap",
				...style,
			}}
		>
			{children}
		</span>
	);
}

function Logo({ size = 44 }: { size?: number }) {
	return (
		<div style={{ fontFamily: DISPLAY, fontSize: size, color: C.ink }}>
			マヂカル
			<span
				style={{
					color: "white",
					WebkitTextStroke: `2px ${C.ink}`,
					paintOrder: "stroke fill",
				}}
			>
				.fm
			</span>
		</div>
	);
}

function Mast({ right }: { right: ReactNode }) {
	return (
		<div
			style={{
				position: "absolute",
				left: SIDE,
				right: SIDE,
				top: 44,
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
			}}
		>
			<Logo />
			<div style={{ display: "flex", gap: 16 }}>{right}</div>
		</div>
	);
}

function PhotoCard({ src, size }: { src: string; size: number }) {
	return (
		<div
			style={{
				position: "relative",
				width: size,
				height: size,
				flexShrink: 0,
				border: `4px solid ${C.ink}`,
				borderRadius: size > 300 ? 32 : 20,
				backgroundColor: "white",
				boxShadow: SHADOW(size > 300 ? 12 : 6),
				overflow: "hidden",
			}}
		>
			<Img
				src={staticFile(src)}
				style={{
					position: "absolute",
					inset: size * 0.07,
					width: size * 0.86,
					height: size * 0.86,
					objectFit: "contain",
				}}
			/>
		</div>
	);
}

function Headline({
	lines,
	highlight,
}: { lines: string[]; highlight: string }) {
	return (
		<div
			style={{
				fontFamily: DISPLAY,
				fontSize: 92,
				lineHeight: 1.18,
				color: C.ink,
				textShadow: "6px 6px 0 #FFFFFF99",
			}}
		>
			{lines.map((line) => (
				<div key={line} style={{ whiteSpace: "nowrap" }}>
					{line}
				</div>
			))}
			<span
				style={{
					display: "inline-block",
					marginTop: 12,
					padding: "0 30px",
					backgroundColor: C.sun,
					border: `4px solid ${C.ink}`,
					borderRadius: 28,
					boxShadow: SHADOW(8),
					textShadow: "none",
					whiteSpace: "nowrap",
				}}
			>
				{highlight}
			</span>
		</div>
	);
}

function Collage({ items }: { items: DeckItem[] }) {
	const cols = items.length > 4 ? 3 : 2;
	const size = cols === 3 ? 196 : 250;
	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: `repeat(${cols}, ${size}px)`,
				gap: 26,
			}}
		>
			{items.slice(0, 9).map((item) => (
				<PhotoCard key={item.id} src={item.image} size={size} />
			))}
		</div>
	);
}

function CoverSlide({
	deck,
	number,
	lines,
	highlight,
	right,
}: {
	deck: EpisodeDeck;
	number: number;
	lines: string[];
	highlight: string;
	right: ReactNode;
}) {
	const owner = HOSTS[deck.owner].name;
	return (
		<Dotted color={C.lilac}>
			<Mast
				right={
					<>
						<Chip bg={C.sun}>#{number}</Chip>
						<Chip>{deck.period}</Chip>
					</>
				}
			/>
			<div
				style={{
					position: "absolute",
					left: SIDE,
					right: SIDE,
					top: 150,
					height: 640,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div>
					<Headline lines={lines} highlight={highlight} />
					<div style={{ display: "flex", gap: 20, marginTop: 44 }}>
						<Chip bg={OWNER_COLORS[deck.owner]} style={{ fontSize: 36 }}>
							{owner}の買い物
						</Chip>
						{right}
					</div>
				</div>
				<Collage items={deck.items} />
			</div>
		</Dotted>
	);
}

function nameSize(name: string) {
	if (name.length <= 10) return 88;
	if (name.length <= 16) return 72;
	if (name.length <= 24) return 60;
	return 50;
}

function PriceTag({ tag }: { tag: DeckTag }) {
	return (
		<div
			style={{
				position: "relative",
				alignSelf: "flex-start",
				minWidth: 520,
				border: `4px solid ${C.ink}`,
				borderRadius: 28,
				backgroundColor: "white",
				boxShadow: SHADOW(8),
				padding: "22px 40px 26px",
				display: "flex",
				flexDirection: "column",
				gap: 6,
			}}
		>
			{tag.sticker && (
				<div
					style={{
						position: "absolute",
						top: -40,
						right: -56,
						transform: "rotate(6deg)",
						border: `4px solid ${C.ink}`,
						borderRadius: 999,
						boxShadow: SHADOW(4),
						backgroundColor: C.candy,
						padding: "12px 26px",
						fontFamily: DISPLAY,
						fontSize: 38,
						lineHeight: 1,
						color: C.ink,
						whiteSpace: "nowrap",
					}}
				>
					{tag.sticker}
				</div>
			)}
			<span
				style={{
					fontFamily: BODY,
					fontWeight: 700,
					fontSize: 28,
					color: C.muted,
					letterSpacing: "0.08em",
				}}
			>
				{tag.label}
			</span>
			{tag.price != null && (
				<span
					style={{
						fontFamily: DISPLAY,
						fontSize: 118,
						lineHeight: 1.05,
						color: C.ink,
					}}
				>
					<span style={{ fontSize: 64, marginRight: 6 }}>￥</span>
					{yen(tag.price)}
				</span>
			)}
			{tag.text && (
				<span
					style={{
						fontFamily: DISPLAY,
						fontSize: 66,
						lineHeight: 1.2,
						color: C.ink,
						whiteSpace: "nowrap",
					}}
				>
					{tag.text}
				</span>
			)}
			{tag.strike && (
				<s
					style={{
						fontFamily: BODY,
						fontWeight: 700,
						fontSize: 32,
						color: C.ink,
						textDecorationThickness: 4,
						textDecorationColor: C.candy,
					}}
				>
					{tag.strike}
				</s>
			)}
			{tag.notes?.map((note) => (
				<span
					key={note}
					style={{
						fontFamily: BODY,
						fontWeight: 700,
						fontSize: 32,
						color: C.muted,
					}}
				>
					{note}
				</span>
			))}
		</div>
	);
}

function ProductSlide({
	deck,
	item,
	number,
}: { deck: EpisodeDeck; item: DeckItem; number: number }) {
	const index = deck.items.indexOf(item);
	return (
		<Dotted color={ITEM_COLORS[index % ITEM_COLORS.length]}>
			<Mast
				right={
					<>
						<Chip bg={C.sun}>#{number}</Chip>
						<Chip bg={OWNER_COLORS[deck.owner]}>
							{HOSTS[deck.owner].name}の買い物
						</Chip>
						<Chip style={{ fontFamily: DISPLAY, fontWeight: 400 }}>
							{index + 1} / {deck.items.length}
						</Chip>
					</>
				}
			/>
			<div
				style={{
					position: "absolute",
					left: SIDE,
					right: SIDE,
					top: 150,
					height: 640,
					display: "flex",
					alignItems: "center",
					gap: 80,
				}}
			>
				<PhotoCard src={item.image} size={620} />
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: 24,
						minWidth: 0,
					}}
				>
					<div
						style={{
							fontFamily: BODY,
							fontWeight: 700,
							fontSize: 36,
							color: C.ink,
							opacity: 0.72,
						}}
					>
						{item.brand}
					</div>
					<div
						style={{
							fontFamily: DISPLAY,
							fontSize: nameSize(item.name),
							lineHeight: 1.25,
							color: C.ink,
							textShadow: "5px 5px 0 #FFFFFF8C",
							wordBreak: "keep-all",
							overflowWrap: "anywhere",
						}}
					>
						{item.name}
					</div>
					<div style={{ marginTop: 64, alignSelf: "flex-start" }}>
						<PriceTag tag={item.tag} />
					</div>
					{item.url && (
						<Chip
							style={{
								alignSelf: "flex-start",
								marginTop: 8,
								fontSize: 26,
								fontFamily: "monospace",
							}}
						>
							{item.url}
						</Chip>
					)}
				</div>
			</div>
		</Dotted>
	);
}

function DeckSlide({
	deck,
	slide,
	number,
}: { deck: EpisodeDeck; slide: string; number: number }) {
	if (slide === "cover")
		return (
			<CoverSlide
				deck={deck}
				number={number}
				lines={deck.cover.lines}
				highlight={deck.cover.highlight}
				right={<Chip>{deck.cover.note ?? `${deck.items.length}点`}</Chip>}
			/>
		);
	if (slide === "ending")
		return (
			<CoverSlide
				deck={deck}
				number={number}
				lines={deck.ending.lines}
				highlight={deck.ending.highlight}
				right={deck.ending.note && <Chip>{deck.ending.note}</Chip>}
			/>
		);
	const item = deck.items.find((i) => i.id === slide);
	if (!item) throw new Error(`Unknown deck slide: ${slide}`);
	return <ProductSlide deck={deck} item={item} number={number} />;
}

function findActiveCue(deck: EpisodeDeck, t: number) {
	let active = deck.cues[0];
	for (const cue of deck.cues) {
		if (cue.startSec > t) break;
		active = cue;
	}
	return active;
}

export function SlideEpisodeView({
	data,
	deck,
	t,
}: { data: EpisodeData; deck: EpisodeDeck; t: number }) {
	const cue = findActiveCue(deck, t);
	const page = findCaptionPage(data.pages, t);
	return (
		<AbsoluteFill>
			<DeckSlide deck={deck} slide={cue.slide} number={data.episode.number} />
			{page && (
				<div
					style={{
						position: "absolute",
						left: 80,
						right: 80,
						bottom: 48,
						display: "flex",
						alignItems: "center",
						gap: 36,
					}}
				>
					<EpisodeSpeakerBar activeSpeaker={page.speaker ?? null} />
					<div style={{ flex: 1, minWidth: 0 }}>
						<EpisodeCaption page={page} />
					</div>
				</div>
			)}
		</AbsoluteFill>
	);
}

// サムネイル（1920×1080）: よくあるブラックフライデー動画の組み。大きな英字、帯、白縁取りの商品と割引バッジ
const BF_RED = "#E60012";
const BF_YELLOW = "#FFD400";
const BF_INK = "#111114";
const BF_THEMES = {
	dark: {
		background: `radial-gradient(circle at 74% 48%, #5A0A14 0%, ${BF_INK} 62%)`,
		black: "white",
		friday: BF_YELLOW,
		fridayShadow: BF_RED,
		band: BF_RED,
		bandText: "white",
		hook: "white",
		brand: "#FFFFFFCC",
		number: BF_YELLOW,
		productShadow: "#000000AA",
	},
	light: {
		background: "radial-gradient(circle at 74% 48%, #FFE873 0%, #FFFDF5 60%)",
		black: BF_INK,
		friday: BF_RED,
		fridayShadow: BF_YELLOW,
		band: BF_INK,
		bandText: BF_YELLOW,
		hook: BF_INK,
		brand: `${BF_INK}CC`,
		number: BF_RED,
		productShadow: "#00000055",
	},
} as const;

export type DeckThumbnailSticker = {
	id: string;
	x: number;
	y: number;
	w: number;
	r: number;
	z?: number;
	badge?: { text: string; x: number; y: number; size?: number };
};

export type DeckThumbnailProps = {
	number: number;
	deck: EpisodeDeck;
	hook: string;
	stickers: DeckThumbnailSticker[];
	theme?: keyof typeof BF_THEMES;
};

function Badge({
	text,
	x,
	y,
	size = 190,
}: NonNullable<DeckThumbnailSticker["badge"]>) {
	return (
		<div
			style={{
				position: "absolute",
				left: x,
				top: y,
				width: size,
				height: size,
				borderRadius: "50%",
				backgroundColor: BF_RED,
				border: `8px solid ${BF_YELLOW}`,
				boxShadow: "0 10px 20px #00000080",
				transform: "rotate(-12deg)",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				textAlign: "center",
				fontFamily: HEAVY,
				fontWeight: 900,
				fontSize: size * 0.26,
				lineHeight: 1,
				color: "white",
				zIndex: 10,
				whiteSpace: "pre",
			}}
		>
			{text}
		</div>
	);
}

export function DeckThumbnail({
	number,
	deck,
	hook,
	stickers,
	theme = "dark",
}: DeckThumbnailProps) {
	const t = BF_THEMES[theme];
	const host = deck.owner === "michiru" ? "st-michiru.png" : "st-upamune.png";
	const big: CSSProperties = {
		fontFamily: HEAVY,
		fontWeight: 900,
		fontSize: 230,
		lineHeight: 0.92,
		letterSpacing: "-0.02em",
		transform: "skewX(-8deg)",
		whiteSpace: "nowrap",
	};
	return (
		<AbsoluteFill
			style={{
				backgroundImage: t.background,
				overflow: "hidden",
			}}
		>
			<div style={{ position: "absolute", left: 80, top: 90, zIndex: 5 }}>
				<div style={{ ...big, color: t.black }}>BLACK</div>
				<div
					style={{
						...big,
						color: t.friday,
						textShadow: `10px 10px 0 ${t.fridayShadow}`,
					}}
				>
					FRIDAY
				</div>
				<div
					style={{
						display: "inline-block",
						marginTop: 40,
						padding: "6px 40px 14px",
						backgroundColor: t.band,
						transform: "skewX(-8deg)",
						fontFamily: HEAVY,
						fontWeight: 900,
						fontSize: 130,
						color: t.bandText,
						whiteSpace: "nowrap",
					}}
				>
					購入品紹介
				</div>
				<div
					style={{
						marginTop: 26,
						fontFamily: HEAVY,
						fontWeight: 900,
						fontSize: 116,
						color: t.hook,
						transform: "skewX(-8deg)",
						whiteSpace: "nowrap",
					}}
				>
					{hook}
				</div>
			</div>
			<div
				style={{
					position: "absolute",
					left: 84,
					bottom: 50,
					display: "flex",
					alignItems: "center",
					gap: 18,
					fontFamily: HEAVY,
					fontWeight: 900,
					fontSize: 44,
					color: t.brand,
					zIndex: 5,
				}}
			>
				<span style={{ color: t.number }}>#{number}</span>
				マヂカル.fm
			</div>
			{stickers.map((s) => {
				const item = deck.items.find((i) => i.id === s.id);
				if (!item?.sticker) throw new Error(`No sticker for ${s.id}`);
				return (
					<Img
						key={s.id}
						src={staticFile(item.sticker)}
						style={{
							position: "absolute",
							left: s.x,
							top: s.y,
							width: s.w,
							transform: `rotate(${s.r}deg)`,
							zIndex: s.z ?? 1,
							filter: `drop-shadow(0 12px 14px ${t.productShadow})`,
						}}
					/>
				);
			})}
			{stickers.map((s) =>
				s.badge ? <Badge key={`${s.id}-badge`} {...s.badge} /> : null,
			)}
			<Img
				src={staticFile(`thumbnail/${host}`)}
				style={{
					position: "absolute",
					right: 30,
					bottom: 10,
					width: 230,
					transform: "rotate(6deg)",
					zIndex: 8,
				}}
			/>
		</AbsoluteFill>
	);
}
