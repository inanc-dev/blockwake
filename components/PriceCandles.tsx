import type { Candle } from "@/lib/types";

const VOLUME_HEIGHT = 16;
const BODY = 0.7;

type Props = {
  candles: Candle[];
  span: (candle: Candle) => [from: number, to: number];
  x: (time: number) => number;
  y: (price: number) => number;
};

export function PriceCandles({ candles, span, x, y }: Props) {
  const busiest = Math.max(...candles.map((c) => c[5]), Number.EPSILON);

  return (
    <svg
      className="price-candles"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {candles.map((candle) => {
        const [start, open, high, low, close, volume] = candle;
        const [from, to] = span(candle).map(x);
        const middle = (from + to) / 2;
        const width = (to - from) * BODY;
        const body = { x: middle - width / 2, width };
        const volumeHeight = (volume / busiest) * VOLUME_HEIGHT;
        return (
          <g key={start} data-rising={close >= open}>
            <rect
              {...body}
              className="candle-volume"
              y={100 - volumeHeight}
              height={volumeHeight}
            />
            <line x1={middle} x2={middle} y1={y(high)} y2={y(low)} />
            <rect
              {...body}
              className="candle-body"
              y={y(Math.max(open, close))}
              height={Math.abs(y(open) - y(close))}
            />
          </g>
        );
      })}
    </svg>
  );
}
