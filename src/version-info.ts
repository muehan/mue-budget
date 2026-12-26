declare const require: (id: string) => any;

export const versionInfo = (() => {
    try {
      return require('./git-version.json');
    } catch {
      // In dev the file might not exist:
      return { tag: 'v0.0.0', hash: 'dev' };
    }
  })();