export function EmConstrucao({ titulo }: { titulo: string }) {
  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">{titulo}</h1>
      <p className="mt-2 text-muted-foreground">Em construção</p>
    </main>
  );
}
