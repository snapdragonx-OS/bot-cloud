export class HealthRuntimeState {
  private ready = false;

  setReady(ready: boolean): void {
    this.ready = ready;
  }

  isReady(): boolean {
    return this.ready;
  }
}
