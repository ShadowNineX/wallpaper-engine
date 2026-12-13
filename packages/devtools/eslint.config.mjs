import antfu from '@antfu/eslint-config';

export default antfu({
  type: 'app',
  typescript: true,
  vue: true,
  rules: { 'antfu/reasonable-newline': 'off' },
  stylistic: {
    quotes: 'single',
    semi: true,
  },
});
