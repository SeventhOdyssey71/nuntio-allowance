import {Composition} from "remotion";
import {Film, TOTAL} from "./Film";
import {HeroArt, GateArt, ReceiptsArt} from "./Art";
export const Root = () => (
  <>
    <Composition id="Film" component={Film} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />
    <Composition id="HeroArt" component={HeroArt} durationInFrames={1} fps={30} width={1600} height={1200} />
    <Composition id="GateArt" component={GateArt} durationInFrames={1} fps={30} width={1600} height={1000} />
    <Composition id="ReceiptsArt" component={ReceiptsArt} durationInFrames={1} fps={30} width={1600} height={1000} />
    <Composition id="HeroLoop" component={HeroArt} defaultProps={{bg: "#ffffff"}} durationInFrames={240} fps={30} width={1600} height={1200} />
    <Composition id="GatesLoop" component={GateArt} defaultProps={{bg: "#eef1f8"}} durationInFrames={180} fps={30} width={1600} height={1000} />
    <Composition id="ReceiptsLoop" component={ReceiptsArt} defaultProps={{bg: "#eef1f8"}} durationInFrames={150} fps={30} width={1600} height={1000} />
  </>
);
