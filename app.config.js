// app.json 을 바탕으로, 휴대폰 알림에 필요한 값이 있을 때만 덧붙여요.
//  - google-services.json : Firebase 콘솔에서 받은 안드로이드 앱 설정 (저장소 맨 위에 두기)
//  - EAS_PROJECT_ID       : `npx eas init` 이 만들어 주는 Expo 프로젝트 ID
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const googleServices = path.join(__dirname, 'google-services.json');
  const projectId = process.env.EAS_PROJECT_ID || config.extra?.eas?.projectId;
  return {
    ...config,
    android: {
      ...config.android,
      ...(fs.existsSync(googleServices) ? { googleServicesFile: './google-services.json' } : {}),
    },
    extra: { ...config.extra, ...(projectId ? { eas: { projectId } } : {}) },
  };
};
