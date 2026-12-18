import {Composition} from 'remotion';
import {Montage, MontageProps} from './Montage';
import {HeroPreview} from './HeroPreview';

const empty: MontageProps = {
	duration: 3,
	accent: '#F5D24F',
	subY: 0.53,
	subs: 'word',
	words: [],
	cuts: [],
	events: [],
	sounds: {},
};

export const Root: React.FC = () => (
	<>
	<Composition
		id="Montage"
		component={Montage}
		width={1080}
		height={1920}
		fps={30}
		durationInFrames={90}
		defaultProps={empty}
		calculateMetadata={({props}) => ({
			durationInFrames: Math.max(1, Math.round(props.duration * 30)),
		})}
	/>

	<Composition id="HeroPreview" component={HeroPreview} width={1080} height={1920} fps={30} durationInFrames={1}
		defaultProps={{photo: 'hero_frame.jpg', hero: {}}} />
	</>
);
