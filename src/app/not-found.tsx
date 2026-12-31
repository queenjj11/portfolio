import Link from "next/link";

export default function NotFound() {
  return (
    <main className="gutter flex min-h-svh flex-col justify-center gap-8">
      <h1 className="display title">Blank frame</h1>
      <p className="max-w-[40ch]">Nothing was ever exposed at this address. The rest of the roll is fine.</p>
      <Link href="/" className="btn btn-solid w-fit">Back to the darkroom</Link>
    </main>
  );
}
