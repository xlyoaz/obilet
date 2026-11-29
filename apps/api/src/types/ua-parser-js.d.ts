declare module 'ua-parser-js' {
  export interface UAParserResult {
    ua: string;
    browser: { name?: string; version?: string; major?: string };
    engine: { name?: string; version?: string };
    os: { name?: string; version?: string };
    device: { model?: string; type?: string; vendor?: string };
    cpu: { architecture?: string };
  }

  export default class UAParser {
    constructor(ua?: string);
    getResult(): UAParserResult;
    getBrowser(): UAParserResult['browser'];
    getOS(): UAParserResult['os'];
    getDevice(): UAParserResult['device'];
  }
}
