import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';
import SearchBox from '../src/components/common/SearchBox';
import Dropdown from '../src/components/common/Dropdown';

test('button preserves native form and accessibility attributes',()=>{
 const html=renderToStaticMarkup(createElement(Button,{type:'submit',disabled:true,'aria-label':'Save',variant:'primary'},'Save'));
 assert.match(html,/type="submit"/);assert.match(html,/disabled=""/);assert.match(html,/aria-label="Save"/);assert.match(html,/sv-button/);
});

test('inputs retain their type and search fields retain their accessible label',()=>{
 const checkbox=renderToStaticMarkup(createElement(Input,{type:'checkbox',checked:true,readOnly:true,'aria-label':'Select customer'}));
 assert.match(checkbox,/type="checkbox"/);assert.match(checkbox,/checked=""/);
 const search=renderToStaticMarkup(createElement(SearchBox,{'aria-label':'Search customers',placeholder:'Search customers'}));
 assert.match(search,/type="text"/);assert.match(search,/aria-label="Search customers"/);
});

test('dropdown keeps native select and options for keyboard and assistive technology',()=>{
 const html=renderToStaticMarkup(createElement(Dropdown,{'aria-label':'Area',className:'sv-field',defaultValue:'north'},
  createElement('option',{value:'north'},'North'),createElement('option',{value:'south',disabled:true},'South')));
 assert.match(html,/<select/);assert.match(html,/sv-dropdown/);assert.match(html,/aria-label="Area"/);assert.match(html,/selected=""/);assert.match(html,/disabled=""/);
});
