/** A piece of copy: either real text or a labelled placeholder. */
export type Todo = { readonly todo: string };
export type Text = string | Todo;

export const todo = (label: string): Todo => ({ todo: label });
export const isTodo = (t: Text): t is Todo => typeof t !== "string";
/** Plain-text form for places that cannot render a slot (canvas, PDF, aria). */
export const plain = (t: Text): string => (isTodo(t) ? `Add: ${t.todo}` : t);
