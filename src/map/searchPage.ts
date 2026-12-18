import { KAKAO_JS_KEY } from './config';
import { bridge } from './mapPage';

/**
 * 화면에 보이지 않는 장소 검색 페이지 (카카오 로컬 검색).
 * 앱 → 페이지: { type: 'search', id, query, near }
 * 페이지 → 앱: { type: 'ready' } · { type: 'results', id, items | null } · { type: 'error', reason }
 */
export const searchPage = () => `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<script>${bridge}</script>
<script src="https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_JS_KEY}&autoload=false&libraries=services" onerror="fail('sdk')"></script>
</head><body>
<script>
function handle(m){
  if(m.type!=='search')return;
  var S=kakao.maps.services,opt={size:15};
  if(m.near){opt.location=new kakao.maps.LatLng(m.near.lat,m.near.lng);opt.sort=S.SortBy.DISTANCE;}
  new S.Places().keywordSearch(m.query,function(data,status){
    if(status===S.Status.ZERO_RESULT)return post({type:'results',id:m.id,items:[]});
    if(status!==S.Status.OK)return post({type:'results',id:m.id,items:null});
    post({type:'results',id:m.id,items:data.map(function(d){
      var cat=(d.category_name||'').split('>').pop().trim();
      return {name:d.place_name,lat:+d.y,lng:+d.x,address:d.road_address_name||d.address_name||'',category:cat};
    })});
  },opt);
}
if(window.kakao&&kakao.maps)kakao.maps.load(start);else fail('sdk');
</script>
</body></html>`;
