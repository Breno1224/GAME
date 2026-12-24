/** Barramento de eventos tipado: é por aqui que simulação, visual, interface e áudio conversam. */
type Handler<T> = (payload: T) => void;

export class EventBus<M extends object> {
  private map = new Map<keyof M, Set<Handler<any>>>();
  on<K extends keyof M>(type: K, fn: Handler<M[K]>): () => void {
    let set = this.map.get(type);
    if (!set) this.map.set(type, (set = new Set()));
    set.add(fn);
    return () => set!.delete(fn);
  }
  emit<K extends keyof M>(type: K, payload: M[K]): void {
    const set = this.map.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      // Um ouvinte com defeito não pode derrubar a simulação.
      try { fn(payload); } catch (err) { console.error(`[evento ${String(type)}]`, err); }
    }
  }
  clear(): void { this.map.clear(); }
}
