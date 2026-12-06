/**
 * spec booth-map M1–M7: the map page that runs inside a WebView (phones) or an iframe (web). Leaflet + marker clustering,
 * pinned versions. The app sends booths/colours by message; the page sends taps back. Battery and speed (owner: "make sure
 * it won't burn the mobile"): the page loads once, pins are re-drawn only when the data or the colour mode changes,
 * clustering keeps the pin count low, nothing animates or polls while the map is idle, tiles are cached by the WebView.
 */
export type MapMsgIn =
  | { type: 'set'; pins: MapPin[]; fit: boolean; cluster?: ClusterRule | null }
  | { type: 'focus'; no: number }
  | { type: 'fit' }
  /** spec assembly-boundary M1: the team's assembly outline (GeoJSON Polygon / MultiPolygon, lng-lat). */
  | { type: 'boundary'; geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown } }
  /** spec whatsapp-mylocation M1: the admin's own position (blue dot), map centred on it. */
  | { type: 'me'; lat: number; lng: number }
  | { type: 'pick'; on: boolean }
  | { type: 'layer'; satellite: boolean };
export type MapMsgOut = { type: 'ready' } | { type: 'tap'; no: number } | { type: 'picked'; lat: number; lng: number };
export interface MapPin { no: number; lat: number; lng: number; color: string; dark: boolean; o?: number; r?: number }
/** spec map-results M2: colour a cluster by adding up our and the main rival's votes inside it. */
export interface ClusterRule { margin: number; won: string; close: string; lost: string }

const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist';
const CLUSTER = 'https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist';
/** spec security-fixes SF3: the browser runs these files only if they are byte-for-byte the versions we checked. */
const SRI = {
  leafletJs: 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH',
  leafletCss: 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H',
  clusterJs: 'sha384-eXVCORTRlv4FUUgS/xmOyr66XBVraen8ATNLMESp92FKXLAMiKkerixTiBvXriZr',
  clusterCss: 'sha384-pmjIAcz2bAn0xukfxADbZIb3t8oRT9Sv0rvO+BR5Csr6Dhqq+nZs59P0pPKQJkEV',
};

import { mapColors as C } from '@/design/tokens';

/**
 * spec google-map G1–G3: with a Google Maps key the page draws Google Maps (same messages, same pins, clusters, outline,
 * my location, tap-to-place, street / satellite). If Google cannot load (no key, no network to Google, key refused,
 * quota) the page switches by itself to the Leaflet map and replays what it was showing; the screen never notices.
 */
export function mapHtml(o: { bridge: 'rn' | 'parent'; accent: string; fitLabel: string; googleKey?: string }) {
  const send = o.bridge === 'rn'
    ? 'function send(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(m))}'
    : 'function send(m){parent.postMessage(JSON.stringify(Object.assign({__elvoteMap:1},m)),"*")}';
  const key = o.googleKey && /^[A-Za-z0-9_-]{20,60}$/.test(o.googleKey) ? o.googleKey : '';
  const leafletTags = `<link rel="stylesheet" href="${LEAFLET}/leaflet.css" integrity="${SRI.leafletCss}" crossorigin="anonymous"><link rel="stylesheet" href="${CLUSTER}/MarkerCluster.css" integrity="${SRI.clusterCss}" crossorigin="anonymous">`;
  const leafletScripts = `<script src="${LEAFLET}/leaflet.js" integrity="${SRI.leafletJs}" crossorigin="anonymous"></script><script src="${CLUSTER}/leaflet.markercluster.js" integrity="${SRI.clusterJs}" crossorigin="anonymous"></script>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
${key ? '' : leafletTags}
<style>
html,body,#m{margin:0;height:100%;background:${C.bg};font-family:-apple-system,Segoe UI,Roboto,sans-serif}
.pin{display:flex;align-items:center;justify-content:center;min-width:26px;height:26px;padding:0 4px;box-sizing:border-box;border-radius:13px;border:2px solid ${C.pinBorder};font:600 11px/1 sans-serif;box-shadow:0 1px 3px rgba(0,0,0,.35)}
.pin.sel{transform:scale(1.25);box-shadow:0 0 0 3px ${o.accent}}
.cl{display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:19px;background:${C.cluster};color:${C.pinTextDark};border:3px solid ${C.pinBorder};font:700 13px/1 sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.35)}
.me{width:14px;height:14px;border-radius:7px;background:${C.me};border:3px solid ${C.pinBorder};box-shadow:0 0 0 6px rgba(26,115,232,.25)}
.pick .leaflet-container{cursor:crosshair}

.gpin{position:absolute;transform:translate(-50%,-50%);cursor:pointer}
.gpick{cursor:crosshair}
</style></head><body><div id="m"></div>
${key ? '' : leafletScripts}
<script>
${send}
// last state, replayed if the page has to switch maps
var st={set:null,boundary:null,me:null,layer:null,pick:null},impl=null,fellBack=false;
function onMsg(raw){var m;try{m=typeof raw==='string'?JSON.parse(raw):raw}catch(e){return}if(!m||!m.type)return;
  if(st.hasOwnProperty(m.type))st[m.type]=m;if(impl)impl(m)}
document.addEventListener('message',function(e){onMsg(e.data)});window.addEventListener('message',function(e){onMsg(e.data)});
function replay(){['layer','boundary','set','me','pick'].forEach(function(k){if(st[k])impl(st[k])})}
function initLeaflet(){
var map=L.map('m',{zoomControl:false,maxZoom:19,attributionControl:true,preferCanvas:true,tap:true}).setView([22.5,79],5);
// spec booth-map M1: rural India has no tiles past ~z16/17 ("Map data not yet available"); stretch the last real level instead.
var street=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:16,attribution:'© Esri, HERE, Garmin, © OpenStreetMap',keepBuffer:1,updateWhenIdle:true}).addTo(map);
var sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:17,attribution:'© Esri',keepBuffer:1,updateWhenIdle:true});
var group=L.markerClusterGroup({showCoverageOnHover:false,spiderfyOnMaxZoom:true,disableClusteringAtZoom:16,maxClusterRadius:45,chunkedLoading:true,removeOutsideVisibleBounds:true,animate:false,
  iconCreateFunction:function(c){var bg='',fg='';if(rule){var o=0,r=0,n=0;c.getAllChildMarkers().forEach(function(mk){if(mk.__p&&mk.__p.o!=null){o+=mk.__p.o;r+=mk.__p.r;n++}});if(n){var d=o-r;bg=d>=rule.margin?rule.won:d<-rule.margin?rule.lost:rule.close;fg=d>=rule.margin||d<-rule.margin?'${C.pinTextDark}':'${C.pinTextLight}'}}
    return L.divIcon({html:'<div class="cl"'+(bg?' style="background:'+bg+';color:'+fg+'"':'')+'>'+c.getChildCount()+'</div>',className:'',iconSize:[38,38]})}});
var rule=null;
map.addLayer(group);
var byNo={},sel=null,me=null,picking=false,bounds=null,outline=null;
function allBounds(){var b=bounds?L.latLngBounds(bounds.getSouthWest(),bounds.getNorthEast()):null;if(outline){var o=outline.getBounds();b=b?b.extend(o):o}return b}
function icon(p,s){return L.divIcon({className:'',iconSize:null,iconAnchor:[13,13],html:'<div class="pin'+(s?' sel':'')+'" style="background:'+p.color+';color:'+(p.dark?'${C.pinTextDark}':'${C.pinTextLight}')+'">'+p.no+'</div>'})}
function setPins(pins,fit){group.clearLayers();byNo={};var ms=[];
  pins.forEach(function(p){var mk=L.marker([p.lat,p.lng],{icon:icon(p,false),keyboard:false});mk.__p=p;mk.on('click',function(){select(p.no);send({type:'tap',no:p.no})});byNo[p.no]=mk;ms.push(mk)});
  group.addLayers(ms);if(pins.length){bounds=L.latLngBounds(pins.map(function(p){return[p.lat,p.lng]}));if(fit)map.fitBounds(bounds,{padding:[30,30],maxZoom:15})}}
function select(no){if(sel&&byNo[sel])byNo[sel].setIcon(icon(byNo[sel].__p,false));sel=no;if(byNo[no])byNo[no].setIcon(icon(byNo[no].__p,true))}
function handle(m){
  if(m.type==='set'){rule=m.cluster||null;setPins(m.pins,m.fit)}
  else if(m.type==='focus'&&byNo[m.no]){group.zoomToShowLayer(byNo[m.no],function(){map.setView(byNo[m.no].getLatLng(),Math.max(map.getZoom(),16));select(m.no)})}
  else if(m.type==='fit'){var fb=allBounds();if(fb)map.fitBounds(fb,{padding:[30,30],maxZoom:15})}
  else if(m.type==='boundary'){if(outline)map.removeLayer(outline);outline=L.geoJSON({type:'Feature',properties:{},geometry:m.geometry},{interactive:false,style:{color:'${o.accent}',weight:3,opacity:.9,fillColor:'${o.accent}',fillOpacity:.05}}).addTo(map);outline.bringToBack();if(!bounds)map.fitBounds(outline.getBounds(),{padding:[20,20]})}
  else if(m.type==='me'){var ll=[m.lat,m.lng];if(me)me.setLatLng(ll);else me=L.marker(ll,{icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[14,14]}),interactive:false,keyboard:false}).addTo(map);map.setView(ll,Math.max(map.getZoom(),15))}
  else if(m.type==='pick'){picking=m.on;document.body.classList.toggle('pick',m.on)}
  else if(m.type==='layer'){if(m.satellite){map.removeLayer(street);sat.addTo(map)}else{map.removeLayer(sat);street.addTo(map)}}}
map.on('click',function(e){if(picking)send({type:'picked',lat:e.latlng.lat,lng:e.latlng.lng})});
return handle}

function startLeaflet(){
  function add(tag,attrs){var el=document.createElement(tag);for(var k in attrs)el.setAttribute(k,attrs[k]);document.head.appendChild(el);return el}
  add('link',{rel:'stylesheet',href:'${LEAFLET}/leaflet.css',integrity:'${SRI.leafletCss}',crossorigin:'anonymous'});
  add('link',{rel:'stylesheet',href:'${CLUSTER}/MarkerCluster.css',integrity:'${SRI.clusterCss}',crossorigin:'anonymous'});
  var a=add('script',{src:'${LEAFLET}/leaflet.js',integrity:'${SRI.leafletJs}',crossorigin:'anonymous'});
  a.onload=function(){var b=add('script',{src:'${CLUSTER}/leaflet.markercluster.js',integrity:'${SRI.clusterJs}',crossorigin:'anonymous'});b.onload=function(){impl=initLeaflet();replay();send({type:'ready'})}};
}
${key ? `
function fallback(){if(fellBack)return;fellBack=true;impl=null;var el=document.getElementById('m');el.innerHTML='';el.removeAttribute('style');el.className='';startLeaflet()}
window.gm_authFailure=fallback;
var gTimer=setTimeout(function(){if(!impl)fallback()},12000);
function initGoogle(){
  var g=google.maps,map=new g.Map(document.getElementById('m'),{center:{lat:22.5,lng:79},zoom:5,mapTypeId:'roadmap',disableDefaultUI:true,clickableIcons:false,gestureHandling:'greedy',keyboardShortcuts:false,maxZoom:20,
    styles:[{featureType:'poi.business',stylers:[{visibility:'off'}]},{featureType:'poi',elementType:'labels.icon',stylers:[{visibility:'off'}]},{featureType:'transit',elementType:'labels.icon',stylers:[{visibility:'off'}]}]});
  var pins=[],byNo={},sel=null,me=null,rule=null,picking=false,outlineB=null,divs=[];
  function Layer(){this.div=null}Layer.prototype=new g.OverlayView();
  Layer.prototype.onAdd=function(){this.div=document.createElement('div');this.div.style.position='absolute';this.getPanes().overlayMouseTarget.appendChild(this.div)};
  Layer.prototype.onRemove=function(){if(this.div&&this.div.parentNode)this.div.parentNode.removeChild(this.div);this.div=null};
  Layer.prototype.draw=function(){var pr=this.getProjection();if(!pr||!this.div)return;var z=map.getZoom()||0,box=this.div;box.innerHTML='';
    var cells={},list=[];pins.forEach(function(p){var pt=pr.fromLatLngToDivPixel(new g.LatLng(p.lat,p.lng));if(!pt)return;
      if(z>=16){list.push({ps:[p],x:pt.x,y:pt.y});return}
      var k=Math.floor(pt.x/45)+':'+Math.floor(pt.y/45);if(!cells[k]){cells[k]={ps:[],x:0,y:0};list.push(cells[k])}var c=cells[k];c.ps.push(p);c.x+=pt.x;c.y+=pt.y});
    list.forEach(function(c){var n=c.ps.length,el=document.createElement('div');el.className='gpin';
      if(n===1){var p=c.ps[0];el.style.left=c.x+'px';el.style.top=c.y+'px';
        el.innerHTML='<div class="pin'+(p.no===sel?' sel':'')+'" style="background:'+p.color+';color:'+(p.dark?'${C.pinTextDark}':'${C.pinTextLight}')+'">'+p.no+'</div>';
        el.addEventListener('click',function(ev){ev.stopPropagation();select(p.no);send({type:'tap',no:p.no})})}
      else{el.style.left=(c.x/n)+'px';el.style.top=(c.y/n)+'px';var bg='',fg='';
        if(rule){var o=0,r=0,k=0;c.ps.forEach(function(p){if(p.o!=null){o+=p.o;r+=p.r;k++}});if(k){var d=o-r;bg=d>=rule.margin?rule.won:d<-rule.margin?rule.lost:rule.close;fg=d>=rule.margin||d<-rule.margin?'${C.pinTextDark}':'${C.pinTextLight}'}}
        el.innerHTML='<div class="cl"'+(bg?' style="background:'+bg+';color:'+fg+'"':'')+'>'+n+'</div>';
        el.addEventListener('click',function(ev){ev.stopPropagation();var b=new g.LatLngBounds();c.ps.forEach(function(p){b.extend({lat:p.lat,lng:p.lng})});map.fitBounds(b,40)})}
      box.appendChild(el)});
    if(me){var mp=pr.fromLatLngToDivPixel(new g.LatLng(me.lat,me.lng));if(mp){var md=document.createElement('div');md.className='gpin';md.style.left=mp.x+'px';md.style.top=mp.y+'px';md.style.pointerEvents='none';md.innerHTML='<div class="me"></div>';box.appendChild(md)}}};
  var layer=new Layer();layer.setMap(map);
  function redraw(){layer.draw()}
  function select(no){sel=no;redraw()}
  function boundsOf(){var b=new g.LatLngBounds(),any=false;pins.forEach(function(p){b.extend({lat:p.lat,lng:p.lng});any=true});if(outlineB){b.union(outlineB);any=true}return any?b:null}
  function fitTo(b){if(!b)return;map.fitBounds(b,30);var l=g.event.addListenerOnce(map,'idle',function(){if(map.getZoom()>15)map.setZoom(15)})}
  map.addListener('click',function(e){if(picking&&e.latLng)send({type:'picked',lat:e.latLng.lat(),lng:e.latLng.lng()})});
  map.data.setStyle({strokeColor:'${o.accent}',strokeWeight:3,strokeOpacity:.9,fillColor:'${o.accent}',fillOpacity:.05,clickable:false});
  return function(m){
    if(m.type==='set'){rule=m.cluster||null;pins=m.pins||[];byNo={};pins.forEach(function(p){byNo[p.no]=p});redraw();if(m.fit&&pins.length){var pb=new g.LatLngBounds();pins.forEach(function(p){pb.extend({lat:p.lat,lng:p.lng})});fitTo(pb)}}
    else if(m.type==='focus'&&byNo[m.no]){var p=byNo[m.no];map.setCenter({lat:p.lat,lng:p.lng});map.setZoom(Math.max(map.getZoom()||0,16));select(m.no)}
    else if(m.type==='fit'){fitTo(boundsOf())}
    else if(m.type==='boundary'){map.data.forEach(function(f){map.data.remove(f)});var fs=map.data.addGeoJson({type:'Feature',properties:{},geometry:m.geometry});
      outlineB=new g.LatLngBounds();fs.forEach(function(f){f.getGeometry().forEachLatLng(function(ll){outlineB.extend(ll)})})}
    else if(m.type==='me'){me={lat:m.lat,lng:m.lng};map.setCenter(me);map.setZoom(Math.max(map.getZoom()||0,15));redraw()}
    else if(m.type==='pick'){picking=m.on;map.setOptions({draggableCursor:m.on?'crosshair':null})}
    else if(m.type==='layer'){map.setMapTypeId(m.satellite?'hybrid':'roadmap')}
  }}

window.gInit=function(){try{clearTimeout(gTimer);impl=initGoogle();replay();send({type:'ready'})}catch(e){fallback()}};
var gs=document.createElement('script');gs.async=true;gs.onerror=fallback;
gs.src='https://maps.googleapis.com/maps/api/js?key=${key}&v=weekly&loading=async&callback=gInit';document.head.appendChild(gs);
` : `impl=initLeaflet();send({type:'ready'});`}
</script></body></html>`;
}
