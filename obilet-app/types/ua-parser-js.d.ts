declare module 'ua-parser-js' {
  export interface UAParserResult {
    browser: { name?: string; version?: string };
    os: { name?: string; version?: string };
    device: { type?: string; vendor?: string; model?: string };
  }

  export default class UAParser {
    constructor(ua?: string);
    getResult(): UAParserResult;
  }
}
