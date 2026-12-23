/** Empty means the default. The server may run Windows or Linux, so both kinds count. */
export const isFolderAddress = (text: string): boolean =>
  text === "" || /^(?:\/|~(?:[\\/]|$)|[a-z]:[\\/]|\\\\)/i.test(text);
