export interface Display {
  showMessage(message: string): void;
  showError(error: string): void;
  showHeader(title: string): void;
}
