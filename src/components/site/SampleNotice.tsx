import { DISCLAIMERS } from "@/lib/disclaimers";
import { Container } from "./Container";

export function SampleNotice() {
  return (
    <div className="bg-kraft text-[#1b1206]">
      <Container>
        <p className="py-2 text-center text-sm font-semibold">{DISCLAIMERS.sample}</p>
      </Container>
    </div>
  );
}
