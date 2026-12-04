/** @type {import('jest').Config} */
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  // Tests live in backend/test/ and are not part of the tsc build (tsconfig includes only src/).
  testRegex: 'test/.*-spec\\.ts$',
  moduleFileExtensions: ['ts', 'js', 'json'],
  setupFiles: ['<rootDir>/test/setup-env.ts'],
  // Nest 12 packages ship as ESM only, so SWC transpiles them to CommonJS for Jest.
  transformIgnorePatterns: ['/node_modules/(?!.*@nestjs/)'],
  // SWC is used instead of ts-jest because ts-jest does not support TypeScript 7.
  transform: {
    '^.+\\.ts$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', decorators: true },
          transform: { decoratorMetadata: true, legacyDecorator: true },
          target: 'es2022',
        },
        module: { type: 'commonjs' },
      },
    ],
    '^.+\\.js$': [
      '@swc/jest',
      {
        jsc: { parser: { syntax: 'ecmascript' }, target: 'es2022' },
        module: { type: 'commonjs' },
      },
    ],
  },
};
