export class HealthRuntimeState {
  private processReady = false;
  private masterBotReady = false;

  setProcessReady(ready: boolean): void {
    this.processReady = ready;
  }

  isProcessReady(): boolean {
    return this.processReady;
  }

  setMasterBotReady(ready: boolean): void {
    this.masterBotReady = ready;
  }

  isMasterBotReady(): boolean {
    return this.masterBotReady;
  }

  /** API readiness remains the combined health of the process and Master Bot. */
  setReady(ready: boolean): void {
    this.processReady = ready;
    this.masterBotReady = ready;
  }

  isReady(): boolean {
    return this.processReady && this.masterBotReady;
  }
}
