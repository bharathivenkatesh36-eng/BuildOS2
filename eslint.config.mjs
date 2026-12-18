import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'frontend/**/*', 'backend/**/*', 'backup_frontend/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
