export type ColdItem = { id:string; name:string; category:string };

export function coldTraits(item:ColdItem) {
  const name=item.name.toLowerCase().replace(/\s+/g,'');
  const short=/반바지|쇼츠|숏팬츠|숏스커트|짧은치마|미니스커트|미니치마|mini|shorts|shortpants/.test(name);
  const skirt=/스커트|치마|skirt/.test(name);
  const longSkirt=skirt && !short && /롱|맥시|긴치마|긴스커트|발목|long|maxi/.test(name);
  const insulated=item.category==='outer' && /패딩|다운|파카|양털|뽀글이|플리스|후리스|기모|퍼재킷|퍼코트|퍼자켓|털코트|퍼점퍼|puffer|fleece|downjacket|padded/.test(name);
  const coveredTop=item.category==='top' && !/민소매|나시|슬리브리스|반팔|크롭|sleeveless/.test(name) && (/긴팔|롱슬리브|니트|스웨터|셔츠|블라우스|후드|기모|맨투맨|가디건/.test(name) || ['fit-01','fit-02','fit-03','fit-04','fit-05'].includes(item.id));
  const fullBottom=item.category==='bottom' && !short && (longSkirt || (!skirt && (/팬츠|바지|슬랙스|데님|청바지|trouser|jeans|pants/.test(name) || ['fit-06','fit-07'].includes(item.id))));
  const warmTop=coveredTop && /니트|스웨터|기모|울|후리스|플리스|fleece|wool/.test(name);
  return {insulated,coveredTop,fullBottom,warmTop,longSkirt};
}

export function isColdSuitable(top:ColdItem,bottom:ColdItem,outer:ColdItem,shoes:ColdItem) {
  return coldTraits(top).coveredTop && coldTraits(bottom).fullBottom && coldTraits(outer).insulated && !/샌들|슬리퍼|sandal|slipper/.test(shoes.name.toLowerCase());
}
