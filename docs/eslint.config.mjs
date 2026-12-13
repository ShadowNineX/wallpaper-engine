import antfu from '@antfu/eslint-config';

export default antfu({
  type: 'app',
  typescript: true,
  rules: { 'antfu/reasonable-newline': 'off' },
  stylistic: {
    quotes: 'single',
    semi: true,
  },
});
