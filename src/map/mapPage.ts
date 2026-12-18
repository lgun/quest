import { colors } from '../theme';
import { MAP_FONTS, MAP_TILES, MAPLIBRE } from './config';

/**
 * 페이지와 앱이 메시지를 주고받는 공통 코드.
 * 페이지는 handle(m) 을 정의하고, 준비되면 start() 를 불러요. 준비 전에 온 메시지는 모아 뒀다 넘겨요.
 */
export const bridge = `
function post(m){var s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else if(window.parent!==window)window.parent.postMessage(s,'*');}
var failed=false,ready=false,pending=[];
function fail(r){if(failed||ready)return;failed=true;post({type:'error',reason:r});}
function start(){ready=true;post({type:'ready'});pending.splice(0).forEach(handle);}
window.__recv=function(m){if(!ready){pending.push(m);return;}handle(m);};
window.addEventListener('message',function(e){var m;try{m=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch(_){return;}if(m&&m.__q)window.__recv(m);});
setTimeout(function(){fail('timeout');},15000);
`;

/** 길 굵기: 멀리서는 가늘게, 가까이서는 굵게 */
const width = (far: number, mid: number, near: number) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, far, 15, mid, 18, near];
const label = ['coalesce', ['get', 'name:ko'], ['get', 'name']];
const halo = { 'text-halo-color': colors.mapGround, 'text-halo-width': 1.3 };

/** 지도 모양: 땅·물·공원·건물·길만. 가게 이름은 그리지 않고, 길 이름·역 이름·동 이름만 옅게. */
const style = {
  version: 8,
  glyphs: MAP_FONTS,
  sources: { omt: { type: 'vector', url: MAP_TILES } },
  layers: [
    { id: 'ground', type: 'background', paint: { 'background-color': colors.mapGround } },
    { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', 'class', 'wood', 'grass'], paint: { 'fill-color': colors.mapGreen } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': colors.mapGreen } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': colors.mapWater } },
    { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 15, paint: { 'fill-color': colors.mapBlock } },
    {
      id: 'lane',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'minor', 'service', 'track', 'path', 'pedestrian'],
      layout: { 'line-cap': 'square' },
      paint: { 'line-color': colors.mapRoad, 'line-width': width(0.5, 2.5, 9) },
    },
    {
      id: 'road',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'],
      layout: { 'line-cap': 'square' },
      paint: { 'line-color': colors.mapRoad, 'line-width': width(2, 8, 26) },
    },
    // 고른 목표까지 노란 점선 (길 위, 글자 아래)
    { id: 'route', type: 'line', source: 'route', paint: { 'line-color': colors.goal, 'line-width': 3, 'line-dasharray': [2, 1.6] } },
    {
      id: 'road-name',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'transportation_name',
      minzoom: 14,
      layout: { 'symbol-placement': 'line', 'text-field': label, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'symbol-spacing': 400 },
      paint: { 'text-color': colors.mapLabel, ...halo },
    },
    {
      id: 'station',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'poi',
      filter: ['==', 'class', 'railway'],
      layout: { 'text-field': label, 'text-font': ['Noto Sans Bold'], 'text-size': 12 },
      paint: { 'text-color': colors.mapLabelStrong, ...halo },
    },
    {
      id: 'area',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'place',
      filter: ['in', 'class', 'city', 'town', 'village', 'suburb', 'quarter', 'neighbourhood'],
      layout: { 'text-field': label, 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-letter-spacing': 0.15 },
      paint: { 'text-color': colors.mapLabel, ...halo },
    },
  ],
};

/**
 * 지도 페이지 (폰: WebView, 웹: iframe). 목표는 노란 원, 나는 파란 화살표, 고른 목표까지 노란 점선.
 * 앱 → 페이지: { type: 'state', goals, selectedId, me, pad } · { type: 'center' }
 * 페이지 → 앱: { type: 'ready' } · { type: 'select', id } · { type: 'error', reason }
 */
export const mapPage = () => `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE}.css">
<style>
html,body,#map{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:${colors.mapGround}}
.goal{width:48px;height:48px;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:.55;-webkit-tap-highlight-color:transparent}
.goal .ring{position:relative;width:24px;height:24px;box-sizing:border-box;border-radius:50%;border:2px solid ${colors.goal};background:${colors.goalSoft};display:flex;align-items:center;justify-content:center}
.goal .dot{width:8px;height:8px;border-radius:50%;background:${colors.goal}}
.goal.on{opacity:1}
.goal.on .ring{width:34px;height:34px}
.goal.on .dot{width:10px;height:10px}
.goal.on .ring::after{content:'';position:absolute;top:-2px;right:-2px;bottom:-2px;left:-2px;border-radius:50%;border:1.5px solid ${colors.goal};animation:pulse 1.8s ease-out infinite}
@keyframes pulse{from{transform:scale(1);opacity:.8}to{transform:scale(2.6);opacity:0}}
.me{display:block;width:26px;height:26px}
.maplibregl-ctrl-attrib{background:transparent!important;font:10px sans-serif;color:${colors.faint};padding:0 6px!important}
.maplibregl-ctrl-attrib a{color:${colors.faint};text-decoration:none}
</style>
<script>${bridge}</script>
<script src="${MAPLIBRE}.js" onerror="fail('sdk')"></script>
</head><body>
<div id="map"></div>
<script>
var map,meMarker,goalMarkers=[];
var state={goals:[],selectedId:null,me:null,pad:{top:0,right:0,bottom:0,left:0}};
var fitted=false,fittedWithMe=false;
var EMPTY={type:'FeatureCollection',features:[]};
function lngLat(p){return [p.lng,p.lat];}

function handle(m){
  if(m.type==='state'){
    var prev=state.selectedId;state=m;draw();
    var credit=document.querySelector('.maplibregl-ctrl-bottom-left');if(credit)credit.style.bottom=(m.safeBottom||0)+'px';
    if(!fitted||m.selectedId!==prev||(m.me&&!fittedWithMe))fit(fitted);
  }else if(m.type==='center'&&state.me){
    map.easeTo({center:lngLat(state.me),zoom:Math.max(map.getZoom(),16),padding:state.pad,duration:500});
  }
}

function goalEl(g,on){
  var d=document.createElement('div');d.className='goal'+(on?' on':'');
  d.innerHTML='<div class="ring"><div class="dot"></div></div>';
  d.addEventListener('click',function(e){e.stopPropagation();post({type:'select',id:g.id});});
  return d;
}

function draw(){
  goalMarkers.forEach(function(x){x.remove();});goalMarkers=[];
  var sel=null;
  state.goals.forEach(function(g){
    var on=g.id===state.selectedId;if(on)sel=g;
    goalMarkers.push(new maplibregl.Marker({element:goalEl(g,on)}).setLngLat(lngLat(g)).addTo(map));
  });
  if(state.me){
    if(!meMarker){
      var el=document.createElement('div');
      el.innerHTML='<svg class="me" viewBox="-13 -13 26 26"><path d="M0 -11 L8 8 L0 3 L-8 8 Z" fill="${colors.me}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      meMarker=new maplibregl.Marker({element:el,rotationAlignment:'map'}).setLngLat(lngLat(state.me)).addTo(map);
    }else meMarker.setLngLat(lngLat(state.me));
    meMarker.setRotation(state.me.heading||0);
  }else if(meMarker){meMarker.remove();meMarker=null;}
  map.getSource('route').setData(sel&&state.me?{type:'Feature',geometry:{type:'LineString',coordinates:[lngLat(state.me),lngLat(sel)]}}:EMPTY);
}

// 나와 고른 목표가 가장자리 HUD 에 가리지 않고 함께 보이게 맞춰요.
function fit(smooth){
  var sel=null;state.goals.forEach(function(g){if(g.id===state.selectedId)sel=g;});
  var pts=[];if(sel)pts.push(sel);if(state.me)pts.push(state.me);
  if(!pts.length)pts=state.goals.slice();
  if(!pts.length)return;
  var dur=smooth?600:0;
  if(pts.length===1){
    map.easeTo({center:lngLat(pts[0]),zoom:16,padding:state.pad,duration:dur});
  }else{
    var b=new maplibregl.LngLatBounds();pts.forEach(function(x){b.extend(lngLat(x));});
    map.fitBounds(b,{padding:state.pad,maxZoom:16.5,duration:dur});
  }
  fitted=true;if(state.me)fittedWithMe=true;
}

if(window.maplibregl){
  var style=${JSON.stringify(style)};
  style.sources.route={type:'geojson',data:EMPTY};
  map=new maplibregl.Map({container:'map',style:style,center:[126.978,37.5665],zoom:15,minZoom:5,maxZoom:18.5,
    dragRotate:false,pitchWithRotate:false,attributionControl:false});
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  // 지도 자료 출처 (꼭 보여야 해요)
  map.addControl(new maplibregl.AttributionControl({compact:false}),'bottom-left');
  map.on('load',start);
}else fail('sdk');
</script>
</body></html>`;
