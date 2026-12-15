import type { RawShareItem, SharePostMeta } from './shareAnalytics';

export interface SavedAnalysisSession {
  id: string;
  name: string;
  updatedAt: string;
  meta: SharePostMeta;
  rawShares: RawShareItem[];
}

export const SAMPLE_SESSIONS: SavedAnalysisSession[] = [
  {
    id: 'session-ra-mat-bo-suu-tap',
    name: 'Chiến dịch Ra mắt Thu Đông 2026',
    updatedAt: '2026-12-14 09:40',
    meta: {
      originalUrl:
        'https://www.facebook.com/MienNhietDoiStudio/posts/pfbid02x9LmQ8nK4v7Tr5zY2w1Pq?__cft__[0]=AZX9&__tn__=%2CO%2CP-R',
      canonicalUrl:
        'https://www.facebook.com/MienNhietDoiStudio/posts/pfbid02x9LmQ8nK4v7Tr5zY2w1Pq',
      pageName: 'Miền Nhiệt Đới Studio',
      displayedShares: '34 lượt chia sẻ',
    },
    rawShares: [
      {
        accountName: 'Nguyễn Minh Anh',
        sharedAt: '14/12/2026 08:12',
        shareUrl:
          'https://www.facebook.com/groups/384920184729104/posts/992817263541/?ref=share&mibextid=NSMWBT',
        groupName: 'Hội Yêu Thời Trang Tối Giản Việt Nam',
      },
      {
        accountName: 'Nguyễn Minh Anh',
        sharedAt: '14/12/2026 08:13',
        shareUrl:
          'https://www.facebook.com/groups/384920184729104/posts/992817263541?fbclid=IwAR3x9K2m8',
        groupName: 'hội yêu thời trang tối giản việt nam',
      },
      {
        accountName: 'Trần Quốc Bảo',
        sharedAt: '14/12/2026 08:25',
        shareUrl:
          'https://www.facebook.com/groups/384920184729104/posts/992819948120/?__cft__[0]=AZW1',
        groupName: 'HỘI YÊU THỜI TRANG TỐI GIẢN VIỆT NAM',
      },
      {
        accountName: 'Lê Thảo Vy',
        sharedAt: '14/12/2026 08:31',
        shareUrl:
          'https://www.facebook.com/permalink.php?story_fbid=pfbid0299182736&id=100028471920111&__cft__[0]=AZU8',
        groupName: '',
      },
      {
        accountName: 'Lê Thảo Vy',
        sharedAt: '14/12/2026 08:31',
        shareUrl:
          'https://www.facebook.com/permalink.php?story_fbid=pfbid0299182736&id=100028471920111&mibextid=xfxF2i',
        groupName: '',
      },
      {
        accountName: 'Phạm Hoàng Nam',
        sharedAt: '14/12/2026 08:44',
        shareUrl:
          'https://www.facebook.com/groups/reviewthoitranghn/posts/441827361920/',
        groupName: 'Review Thời Trang Hà Nội',
      },
      {
        accountName: 'Nguyễn Minh Anh',
        sharedAt: '14/12/2026 08:50',
        shareUrl:
          'https://www.facebook.com/groups/reviewthoitranghn/posts/441829018455/?ref=group_header',
        groupName: 'review thời trang hà nội',
      },
      {
        accountName: 'Đỗ Khánh Linh',
        sharedAt: '14/12/2026 09:02',
        shareUrl:
          'https://www.facebook.com/groups/726194820194726/posts/182736451920/',
        groupName: '',
      },
      {
        accountName: 'Vũ Gia Huy',
        sharedAt: '14/12/2026 09:08',
        shareUrl:
          'https://www.facebook.com/vugiahuy.official/posts/pfbid0377182934/?mibextid=YxdKMJ',
        groupName: '',
      },
      {
        accountName: 'Trần Quốc Bảo',
        sharedAt: '14/12/2026 09:15',
        shareUrl:
          'https://www.facebook.com/groups/384920184729104/posts/992825551002/',
        groupName: 'Hội Yêu Thời Trang Tối Giản Việt Nam',
      },
      {
        accountName: 'Bùi Phương Thảo',
        sharedAt: '14/12/2026 09:19',
        shareUrl:
          'https://www.facebook.com/groups/sanhanglocalbrand/posts/615243819201/?fbclid=IwZXh0bg',
        groupName: 'Săn Hàng Local Brand Chính Hãng',
      },
      {
        accountName: 'Nguyễn Minh Anh',
        sharedAt: '14/12/2026 09:24',
        shareUrl:
          'https://www.facebook.com/nguyenminhanh.design/posts/pfbid0488291045/',
        groupName: '',
      },
      {
        accountName: 'Hoàng Đức Thịnh',
        sharedAt: '14/12/2026 09:29',
        shareUrl:
          'https://www.facebook.com/groups/sanhanglocalbrand/posts/615249981234/',
        groupName: 'săn hàng local brand chính hãng',
      },
      {
        accountName: 'Đỗ Khánh Linh',
        sharedAt: '14/12/2026 09:33',
        shareUrl:
          'https://www.facebook.com/permalink.php?story_fbid=pfbid0511203948&id=100041928374651&ref=embed_post',
        groupName: '',
      },
      {
        accountName: 'Phạm Hoàng Nam',
        sharedAt: '14/12/2026 09:36',
        shareUrl:
          'https://www.facebook.com/groups/reviewthoitranghn/posts/441835112904/',
        groupName: 'Review Thời Trang Hà Nội',
      },
      {
        accountName: 'Ngô Thanh Tùng',
        sharedAt: '14/12/2026 09:38',
        shareUrl:
          'https://www.facebook.com/groups/sanhanglocalbrand/posts/615249981234?ref=share',
        groupName: 'Săn Hàng Local Brand Chính Hãng',
      },
      {
        accountName: '',
        sharedAt: '14/12/2026 09:39',
        shareUrl:
          'https://www.facebook.com/groups/726194820194726/posts/182740119822/',
        groupName: '',
      },
    ],
  },
  {
    id: 'session-workshop-ai-marketing',
    name: 'Workshop Thực chiến Seeding 2026',
    updatedAt: '2026-12-12 16:15',
    meta: {
      originalUrl:
        'https://www.facebook.com/HoiMarketingSoVN/posts/pfbid09kLm3P8qR2vT1wX?fbclid=IwAR1abc',
      canonicalUrl: 'https://www.facebook.com/HoiMarketingSoVN/posts/pfbid09kLm3P8qR2vT1wX',
      pageName: 'Hội Marketing Số Việt Nam',
      displayedShares: '18 lượt chia sẻ',
    },
    rawShares: [
      {
        accountName: 'Đặng Tuấn Kiệt',
        sharedAt: '12/12/2026 14:10',
        shareUrl: 'https://www.facebook.com/groups/congdongdigitalvn/posts/7712349012/',
        groupName: 'Cộng Đồng Digital Marketing VN',
      },
      {
        accountName: 'Đặng Tuấn Kiệt',
        sharedAt: '12/12/2026 14:12',
        shareUrl:
          'https://www.facebook.com/groups/congdongdigitalvn/posts/7712349012?__tn__=-UC*F',
        groupName: 'cộng đồng digital marketing vn',
      },
      {
        accountName: 'Võ Ngọc Hân',
        sharedAt: '12/12/2026 14:40',
        shareUrl: 'https://www.facebook.com/groups/congdongdigitalvn/posts/7712511820/',
        groupName: 'Cộng Đồng Digital Marketing VN',
      },
      {
        accountName: 'Trịnh Quang Minh',
        sharedAt: '12/12/2026 15:05',
        shareUrl:
          'https://www.facebook.com/permalink.php?story_fbid=pfbid0881928374&id=100081927364510',
        groupName: '',
      },
      {
        accountName: 'Võ Ngọc Hân',
        sharedAt: '12/12/2026 15:22',
        shareUrl: 'https://www.facebook.com/groups/contentcreatorvn/posts/3192837461/',
        groupName: 'Content Creator Việt Nam',
      },
      {
        accountName: 'Lý Hoài An',
        sharedAt: '12/12/2026 15:50',
        shareUrl: 'https://www.facebook.com/lyhoaian.media/posts/pfbid0192837465/',
        groupName: '',
      },
    ],
  },
];

export const SAMPLE_BULK_URLS = [
  'https://www.facebook.com/groups/384920184729104/posts/992817263541/?ref=share&mibextid=NSMWBT',
  'https://www.facebook.com/groups/384920184729104/posts/992817263541?fbclid=IwAR3x9K2m8',
  'https://www.facebook.com/permalink.php?story_fbid=pfbid0299182736&id=100028471920111&__cft__[0]=AZU8',
  'https://www.facebook.com/permalink.php?story_fbid=pfbid0299182736&id=100028471920111&mibextid=xfxF2i',
  'https://www.facebook.com/groups/reviewthoitranghn/posts/441827361920/#comments',
  'https://www.facebook.com/vugiahuy.official/posts/pfbid0377182934/?mibextid=YxdKMJ',
].join('\n');
