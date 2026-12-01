// Install at the project root as commitlint.config.mjs.
// Development tooling only; this file does not configure DSH model routing.
export default {
  extends: ['@commitlint/config-angular'],
  // Every commit must satisfy the project convention, including merge/release messages.
  defaultIgnores: false,
  plugins: [{
    rules: {
      'message-has-han': (parsed) => {
        const message = [parsed.header, parsed.body, parsed.footer]
          .filter((value) => typeof value === 'string')
          .join('\n');
        return [
          /\p{Script=Han}/u.test(message),
          '提交消息至少包含一个汉字（标题、正文或页脚）',
        ];
      },
    },
  }],
  rules: {
    'message-has-han': [2, 'always'],
  },
};
