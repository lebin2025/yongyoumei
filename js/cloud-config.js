/**
 * WorkBuddy 云服务配置（跨设备同步）
 * 所有前端模块共用一个 cloud 客户端实例
 * endpoint / publishableKey 来自云服务激活时返回的 publicConfig
 */
const CLOUD_PUBLIC_CONFIG = {
  endpoint: 'https://doc-template-system.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_NEazRCpMo5dSBUc74gnIAm_Vd1lDqbw3EprUolbkNToZp2JxJyDeDUg'
};

let CLOUD_INIT_ERROR = '';
let cloud = null;
if (typeof WorkBuddyCloud === 'undefined' || !WorkBuddyCloud.createWorkBuddyCloud) {
  CLOUD_INIT_ERROR = '云服务组件未加载（CDN 不可达）';
} else {
  try {
    cloud = WorkBuddyCloud.createWorkBuddyCloud(CLOUD_PUBLIC_CONFIG);
  } catch (e) {
    CLOUD_INIT_ERROR = '云服务初始化失败：' + (e.message || e);
  }
}
