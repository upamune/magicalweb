import {
	AbsoluteFill,
	Audio,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";
import { ClassicEpisodeView } from "./episode/ClassicEpisodeView";
import { SlideEpisodeView } from "./episode/Deck";
import { StreetVideoView } from "./episode/StreetVideoView";
import { validateLocationCues } from "./episode/locationTimeline.mjs";
import {
	findActiveVideoSegment,
	validateVideoSegments,
} from "./episode/videoTimeline.mjs";
import type { EpisodeData, EpisodeLayer } from "./types";

export const Episode: React.FC<{ data: EpisodeData; layer?: EpisodeLayer }> = ({
	data,
	layer = "full",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const t = frame / fps;
	validateVideoSegments(data.videoSegments, data.durationSec, fps);
	validateLocationCues(data.locationCues, data.durationSec);
	const segment = findActiveVideoSegment(data.videoSegments ?? [], t);
	if (data.deck)
		return (
			<AbsoluteFill>
				<Audio src={staticFile(data.audioFile)} />
				<SlideEpisodeView data={data} deck={data.deck} t={t} />
			</AbsoluteFill>
		);
	return (
		<AbsoluteFill>
			<Audio src={staticFile(data.audioFile)} />
			{segment ? (
				layer !== "title" && (
					<StreetVideoView data={data} segment={segment} t={t} />
				)
			) : (
				<ClassicEpisodeView data={data} t={t} layer={layer} />
			)}
		</AbsoluteFill>
	);
};
