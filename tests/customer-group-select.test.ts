import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import CustomerGroupSelect,{filterCollectionAgents,customerGroupPosition} from '@/src/screens/announcements/CustomerGroupSelect';

test('customer group filtering supports case, whitespace and Tamil text',()=>{
 const agents=['KANNAMMAL','முருகன்','Kathir'];
 assert.deepEqual(filterCollectionAgents(agents,''),agents);
 assert.deepEqual(filterCollectionAgents(agents,' kann '),['KANNAMMAL']);
 assert.deepEqual(filterCollectionAgents(agents,'முரு'),['முருகன்']);
 assert.deepEqual(filterCollectionAgents(agents,'missing'),[]);
});
test('customer group control retains the selected value when closed',()=>{
 const html=renderToStaticMarkup(createElement(CustomerGroupSelect,{agents:['KANNAMMAL','முருகன்'],value:'முருகன்',disabled:false,onChange:()=>{}}));
 assert.match(html,/aria-haspopup="listbox"/);
 assert.match(html,/aria-expanded="false"/);
 const allHtml=renderToStaticMarkup(createElement(CustomerGroupSelect,{agents:[],value:"",disabled:false,onChange:()=>{}}));
 assert.match(allHtml,/All customers/);
 assert.doesNotMatch(html,/KANNAMMAL/);
 assert.match(html,/முருகன்/);
 assert.doesNotMatch(html,/role="listbox"/);
});

test('group menu stays within the viewport and flips above the trigger when needed',()=>{
 assert.deepEqual(customerGroupPosition({left:100,top:100,bottom:140,width:320},{width:1200,height:800}),{left:100,width:320,maxHeight:320,top:147});
 assert.deepEqual(customerGroupPosition({left:1100,top:720,bottom:760,width:320},{width:1200,height:800}),{left:872,width:320,maxHeight:320,bottom:87});
});
