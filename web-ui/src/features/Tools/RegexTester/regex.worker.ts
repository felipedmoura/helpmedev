/// <reference lib="webworker" />
import { evaluateRegex, type RegexRequest } from './regex';

self.onmessage = (event: MessageEvent<RegexRequest>) => {
  self.postMessage(evaluateRegex(event.data));
};
