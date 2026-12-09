import { ClientGate } from "@/components/layout/client-gate";
import type { Metadata } from "next";
import { TodoBoard } from "@/components/board/todo-board";

export const metadata: Metadata = { title: "To-dos" };

export default function Page() {
  return (
    <ClientGate>
      <TodoBoard />
    </ClientGate>
  );
}
