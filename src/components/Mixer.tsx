import { Headphones, SlidersVertical, Info } from "lucide-react";
import { DeckState } from "../player";
export function Mixer({
  a,
  b,
  master,
  mix,
  fade,
  change,
  info,
}: {
  a: DeckState;
  b: DeckState;
  master: number;
  mix: number;
  fade: (v: number) => void;
  change: (v: number) => void;
  info: () => void;
}) {
  return (
    <section className="mixer panel">
      <h3>
        <SlidersVertical /> MIXER
        <button title="Mixer limitations" onClick={info}>
          <Info />
        </button>
      </h3>
      <div className="channels">
        {[a, b].map((d) => (
          <div className={"channel " + d.side} key={d.side}>
            <b>● {d.side}</b>
            {["GAIN", "HI", "MID", "LOW"].map((label) => (
              <div key={label} className="eq" title="EQ and gain · visual only">
                <i className="knob" />
                <small>{label}</small>
              </div>
            ))}
            <div className="fader">
              <input
                type="range"
                aria-label={"Volume " + d.side}
                value={d.volume}
                onChange={(e) => d.setVolume(+e.target.value)}
              />
            </div>
            <button disabled>
              <Headphones /> CUE
            </button>
          </div>
        ))}
        <div className="center">
          <small>MASTER</small>
          <div
            className="master"
            style={{ "--level": master * 2.7 + "deg" } as React.CSSProperties}
          >
            <i className="knob" />
            <input
              aria-label="Master volume"
              type="range"
              value={master}
              onChange={(e) => change(+e.target.value)}
            />
          </div>
          <strong>{master}%</strong>
          <div className="meters" title="Decorative level meters">
            <div>
              {[6, 3, 0, -3, -6, -9, -12, -18, -24, -36, -48].map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
            {[a, b].map((d) => (
              <i
                key={d.side}
                className={d.playing ? "live" : ""}
                style={
                  {
                    "--vol": 100 - d.output + "%",
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <small>VISUAL</small>
        </div>
      </div>
      <div className="cross">
        <b className="A">A</b>
        <input
          type="range"
          aria-label="Crossfader"
          title="Crossfader · double-click to center"
          value={mix}
          onChange={(e) => fade(+e.target.value)}
          onDoubleClick={() => fade(50)}
        />
        <b className="B">B</b>
      </div>
      <small>
        CROSSFADE ·{" "}
        {mix === 50
          ? "CENTER"
          : mix < 50
            ? "B " + mix * 2 + "%"
            : "A " + (100 - mix) * 2 + "%"}
      </small>
    </section>
  );
}
