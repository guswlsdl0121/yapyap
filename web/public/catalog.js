'use strict';

// Public profiles omit the age band entirely when its owner keeps it private.
const {places, giftKinds, bands:priceBands, band:priceBand} = SantaDomain;
const neighbors = [
  { name:'별', ageBand:'20대', avatar:1, tags:['커피','독서','홈카페'], carrying:true },
  { name:'소복이', avatar:2, tags:['디저트','베이킹','커피'], carrying:false },
  { name:'겨울잠', ageBand:'30대', avatar:4, tags:['향기','캠핑','인테리어'], carrying:true },
  { name:'달토끼', avatar:3, tags:['패션','뜨개질','산책'], carrying:true },
  { name:'빙수', ageBand:'30대', avatar:5, tags:['애플','여행','홈카페'], carrying:false },
  { name:'루돌프', avatar:1, tags:['사진','여행','산책'], carrying:true },
];
const modes = { real:'대면 교환', digital:'비대면 교환' };
const won = n => n.toLocaleString('ko-KR')+'원';
const myTags = [];
const interests = person => person.tags.filter(tag => myTags.includes(tag));
// Ranking uses one score: jamo-bigram Dice per word, then IDF-weighted Monge–Elkan per person.
const interestWeight = SantaDomain.interestWeights(neighbors.map(person=>person.tags));
// demo.related holds the words the server's AI linked to my interests (아이폰 → 애플). Empty when no key is set.
const matchWith = person => SantaDomain.interestMatch(myTags,person.tags,interestWeight,demo.related);
const aiLinks = () => myTags.filter(tag=>demo.related?.[tag]?.length)
  .map(tag=>tag+' → '+demo.related[tag].slice(0,3).join(', ')).join(' · ');
function interestLabel(person) {
  if (!myTags.length) return '내 관심사 미설정';
  const {shared, similar} = matchWith(person);
  return shared.length ? '공통 관심사 '+shared.length+'개' : similar.length ? '비슷한 관심사 '+similar.length+'개' : '공통 관심사 0개';
}
const interestClose = person => matchWith(person).score > 0;

// Keep the simulated service's public projections separate from its sample contents.
// All data is fictional. Production access checks and storage must live on a server.
const catalog = (() => {
  const contents = new Map();
  const cards = [];
  function add(mode,peer,index,image,title,amount,place) {
    const id = mode+'-'+(peer===null?'me':'peer')+index;
    const card=Object.freeze({id,mode,peer,band:priceBand(amount),place});
    cards.push(card);
    contents.set(id,{...card,image,title,amount,place});
  }
  for(const mode of Object.keys(modes)) {
    const physical = mode==='real';
    const own = physical ? [
      [0,'커피 드립백 세트',11200],[3,'포레스트 캔들',16500],
      [7,'딸기 케이크 세트',24000],[4,'초코칩 쿠키',8900],[8,'영화 관람권 세트',32000]
    ] : [
      [0,'윈터 드립백 세트',11200],[4,'버터 쿠키 상자',15200],
      [1,'홈카페 머그 세트',21900],[3,'미니 소이 캔들',9500]
    ];
    const peers = [
      [1,'눈꽃 머그컵',12300],[7,'딸기 생크림 케이크',15900],[3,'시더우드 캔들',16600],
      [2,'포근한 니트 머플러',18900],[6,'콜드브루 라떼 세트',12500],[5,'일회용 필름 카메라',26000]
    ];
    // Own real samples start on a tree so a visitor can apply without registering first.
    own.forEach((data,i)=>add(mode,null,i,...data,physical ? [0,1,2,0,1][i] : undefined));
    // Seed matching gifts in each tree. Existing IDs keep saved exchanges usable.
    const locations = [0,1,2,0,1,2];
    peers.forEach((data,i)=>add(mode,i,i,...data,physical ? locations[i] : undefined));
    if (physical) {
      add(mode,2,6,3,'겨울밤 미니 캔들',7900,0);
      add(mode,5,7,5,'포켓 필름 카메라',32500,0);
      add(mode,1,8,7,'크리스마스 케이크',25000,0);
      add(mode,0,9,0,'싱글 오리진 원두',24000,1);
      add(mode,3,10,4,'진저브레드 쿠키',9500,1);
      add(mode,4,11,8,'영화관 커플 티켓',31000,2);
    }
  }
  const details = id => contents.get(id) || demo.custom.find(g=>g.id===id);
  // New placements include the sample gifts. Older registrations carry their own place.
  const located = gift => ({...gift,place:demo.placements[gift.id]?.place ?? gift.place});
  // A visitor starts with no gifts of their own. Own samples stay only where an earlier exchange still refers to them.
  const shown = g => g.peer!==null || demo.offers.some(o=>o.mine===g.id);
  return {
    list() {
      const registered = demo.custom.map(({id,mode,amount,place})=>({id,mode,peer:null,band:priceBand(amount),place}));
      return registered.reverse().concat(cards.filter(shown)).map(located);
    },
    tree(place) {
      return [...demo.custom].reverse().concat([...contents.values()].filter(shown))
        .map(g=>SantaDomain.treeGiftCard(located(g),place)).filter(Boolean);
    },
    mine(g) {
      const own = details(g.id);
      if (own?.peer===null) return located(own);
    },
    received(offer,side) {
      if (!demo.offers.includes(offer)) return null;
      return SantaDomain.receivedGift(offer,side,details(side===0 ? offer.theirs : offer.mine));
    }
  };
})();
const privateItem = g => catalog.mine(g);
