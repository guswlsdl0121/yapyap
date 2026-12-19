'use strict';

// Public profiles omit the age band entirely when its owner keeps it private.
const ageBands = ['10대','20대','30대','40대','50대','60대','70대','80대','90대 이상'];
const neighbors = [
  { name:'별', ageBand:'20대', avatar:1, tags:['커피','독서','홈카페'], carrying:true },
  { name:'소복이', avatar:2, tags:['디저트','베이킹','커피'], carrying:false },
  { name:'겨울잠', ageBand:'30대', avatar:4, tags:['향기','캠핑','인테리어'], carrying:true },
  { name:'달토끼', avatar:3, tags:['패션','뜨개질','산책'], carrying:true },
  { name:'빙수', ageBand:'30대', avatar:5, tags:['커피','여행','홈카페'], carrying:false },
  { name:'루돌프', avatar:1, tags:['사진','여행','산책'], carrying:true },
];
const modes = { real:'실물 교환', digital:'디지털 교환' };
const places = [
  { name:'별빛광장 크리스마스트리', address:'마포구 연남로 25', spot:'트리를 정면으로 보고 왼쪽 빨간 우체통 앞', closing:22 },
  { name:'경의선숲길 트리', address:'마포구 숲길로 12', spot:'트리 옆 하얀 눈사람 조형물 앞', closing:21 },
  { name:'책거리 트리', address:'마포구 책거리길 8', spot:'트리 맞은편 초록색 벤치 옆', closing:20 },
];
const priceBands = ['1만 원 미만','1만 원대','2만 원대','3만 원 이상'];
const priceBand = value => priceBands[Math.min(3, Math.floor(value / 10000))];
const won = n => n.toLocaleString('ko-KR')+'원';
const myTags = ['커피','독서','디저트'];
const interests = person => person.tags.filter(tag => myTags.includes(tag));

// Keep the simulated service's public projections separate from its sample contents.
// All data is fictional. Production access checks and storage must live on a server.
const catalog = (() => {
  const contents = new Map();
  const cards = [];
  function add(mode,peer,index,image,title,amount) {
    const id = mode+'-'+(peer===null?'me':'peer')+index;
    const card=Object.freeze({id,mode,peer,band:priceBand(amount)});
    cards.push(card);
    contents.set(id,{...card,image,title,amount});
  }
  for(const mode of Object.keys(modes)) {
    const physical = mode==='real';
    const own = physical ? [
      [0,'커피 드립백 세트',11200],[3,'포레스트 캔들',16500],
      [7,'딸기 케이크 세트',24000],[4,'초코칩 쿠키',8900]
    ] : [
      [0,'윈터 드립백 세트',11200],[4,'버터 쿠키 상자',15200],
      [1,'홈카페 머그 세트',21900],[3,'미니 소이 캔들',9500]
    ];
    const peers = [
      [1,'눈꽃 머그컵',12300],[7,'딸기 생크림 케이크',15900],[3,'시더우드 캔들',16600],
      [2,'포근한 니트 머플러',18900],[6,'콜드브루 라떼 세트',12500],[5,'일회용 필름 카메라',26000]
    ];
    own.forEach((data,i)=>add(mode,null,i,...data));
    peers.forEach((data,i)=>add(mode,i,i,...data));
  }
  const details = id => contents.get(id) || demo.custom.find(g=>g.id===id);
  return {
    list() {
      return cards.concat(demo.custom.map(({id,mode,amount})=>({id,mode,peer:null,band:priceBand(amount)})));
    },
    mine(g) {
      const own = details(g.id);
      if (own?.peer===null) return own;
    },
    opened(offer,side) {
      if (!demo.offers.includes(offer) || ![0,1].includes(side) || !offer.opened?.[side]) return;
      const product = details(side===0 ? offer.theirs : offer.mine);
      if (product?.mode==='digital') return {title:product.title,image:product.image};
    }
  };
})();
const privateItem = g => catalog.mine(g);
