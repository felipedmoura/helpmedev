/**
 * Where a tool processes user input. Shown to users as a privacy indicator.
 */
export enum ToolProcessing {
  /** Runs entirely in the browser; input never leaves the device. */
  Client = 'client',
  /** Input is sent to the HelpMeDev API. */
  Server = 'server',
}
