import type { resolveSession } from "./service";

type Session = NonNullable<Awaited<ReturnType<typeof resolveSession>>>;
type Entry = { session: Session; until: number };

/** One cache per API instance. Writes and staff reads always use the database. */
export class SessionCache {
  private readonly entries = new Map<string, Entry>();
  private readonly hashes = new Map<string, string>();
  private generation = 0;
  private healthyUntil = 0;

  confirmListener(until: number) {
    if (performance.now() >= this.healthyUntil) this.disconnect();
    this.healthyUntil = until;
  }

  disconnect() {
    this.generation++;
    this.healthyUntil = 0;
    this.entries.clear();
    this.hashes.clear();
  }

  invalidate(id: string) {
    this.generation++;
    const hash = this.hashes.get(id);
    if (hash) this.entries.delete(hash);
    this.hashes.delete(id);
  }

  async read(hash: string, load: () => Promise<Session | null>) {
    if (performance.now() >= this.healthyUntil) {
      this.disconnect();
      return load();
    }
    const entry = this.entries.get(hash);
    if (entry) {
      this.entries.delete(hash);
      if (entry.until > Date.now()) {
        this.entries.set(hash, entry);
        return entry.session;
      }
      this.hashes.delete(entry.session.sessionId);
    }
    const generation = this.generation;
    const started = Date.now();
    const session = await load();
    if (
      session?.actor.role === "member" &&
      generation === this.generation &&
      performance.now() < this.healthyUntil
    ) {
      const until = Math.min(started + 30_000, session.expiresAt.getTime());
      if (!this.entries.has(hash) && this.entries.size >= 10_000) {
        const oldest = this.entries.values().next().value!;
        this.entries.delete(oldest.session.tokenHash);
        this.hashes.delete(oldest.session.sessionId);
      }
      this.entries.set(hash, { session, until });
      this.hashes.set(session.sessionId, hash);
    }
    return session;
  }
}
