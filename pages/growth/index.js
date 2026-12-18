import { getLearningMachinePosters } from "../../services/api";

const localPosters = [
  "/assets/learn-machine/haibao-1.jpg",
  "/assets/learn-machine/haibao-2.jpg",
  "/assets/learn-machine/haibao-3.jpg"
];

Page({
  data: {
    contactPhone: "4009006368",
    marketingImages: localPosters,
    usingRemotePosters: false
  },

  onLoad() {
    this.loadPosters();
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar();
    if (tabBar) {
      tabBar.setData({ selected: 2 });
    }
  },

  async loadPosters() {
    try {
      const result = await getLearningMachinePosters();
      const urls = Array.isArray(result && result.posters)
        ? result.posters.map((poster) => poster && poster.url).filter(Boolean)
        : [];
      if (urls.length) {
        this.setData({ marketingImages: urls, usingRemotePosters: true });
      }
    } catch (error) {
      this.useLocalPosters();
    }
  },

  useLocalPosters() {
    if (this.data.usingRemotePosters) {
      this.setData({ marketingImages: localPosters, usingRemotePosters: false });
    }
  },

  callService() {
    const phoneNumber = this.data.contactPhone;
    wx.makePhoneCall({
      phoneNumber,
      fail(error) {
        if (/cancel/i.test(error && error.errMsg)) {
          return;
        }
        wx.showModal({
          title: "电话咨询",
          content: `无法直接拨号，请复制号码 ${phoneNumber} 后手动拨打。`,
          confirmText: "复制号码",
          success({ confirm }) {
            if (confirm) {
              wx.setClipboardData({ data: phoneNumber });
            }
          }
        });
      }
    });
  }
});
