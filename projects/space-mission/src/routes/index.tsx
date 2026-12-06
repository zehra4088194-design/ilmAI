import { createFileRoute } from "@tanstack/react-router";
import { ApsisSim } from "@/components/apsis-sim";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <ApsisSim />;
}
