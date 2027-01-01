import { stone } from "@/lib/solids";
import { Outline } from "./Outline";

const STONE = stone("0x6fe39fdf50abe88f41aaf37c8d16d152e6ee7005");

type Props = { children: React.ReactNode; alert?: boolean };

export function EmptyState({ children, alert = false }: Props) {
  return (
    <div className="empty" role={alert ? "alert" : undefined}>
      <Outline drawing={STONE} />
      <div>{children}</div>
    </div>
  );
}
