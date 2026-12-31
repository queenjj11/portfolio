import { isTodo, type Text } from "@/lib/todo";

/** Renders copy, or a clearly marked slot when it has not been written yet. */
export function Copy({ children }: { children: Text }) {
  if (!isTodo(children)) return <>{children}</>;
  return (
    <span className="slot">
      <span className="sr-only">Placeholder: </span>
      {children.todo}
    </span>
  );
}
