export class HealthRuntimeState {
  private processReady = false;
  private processReadyBoundaryMs: number | undefined;
  private masterBotReady = false;

  setProcessReady(ready: boolean): void {
    this.processReady = ready;
    this.processReadyBoundaryMs = ready ? Date.now() : undefined;
  }

  getProcessReadyBoundaryMs(): number | undefined {
    return this.processReadyBoundaryMs;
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
    this.setProcessReady(ready);
    this.masterBotReady = ready;
  }

  isReady(): boolean {
    return this.processReady && this.masterBotReady;
  }
}
