'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {projectResources,comparePersonalDays}=require('../scripts/combined-records.js');
const data={date:'2027-01-03',time:'12:00:00',loot:800,scavenge:400,villages:25,total:1200};
test('midnight projection uses separate measured times, preserves zero and refuses incomplete or ambiguous readings',()=>{
    assert.deepEqual(projectResources({...data,cached:true}),{loot:1600,scavenge:800,total:2400});
    assert.deepEqual(projectResources({...data,mixed:true,time:'12:00:00–16:00:00',
        serverTimes:{loot:'16:00:00',scavenge:'12:00:00',villages:'12:00:05'}}),{loot:1200,scavenge:800,total:2000});
    assert.equal(projectResources({...data,time:'01:00:00',loot:0,total:400}).total,9600);
    for(const override of [{time:'00:59:59'},{time:'23:01:00–23:02:00'},{pageOnly:true},{total:1201},{loot:null},
        {serverTimes:{loot:'00:59:59',scavenge:'01:00:00'}},{loot:Number.MAX_SAFE_INTEGER,scavenge:0,total:Number.MAX_SAFE_INTEGER}]){
        assert.equal(projectResources({...data,...override}),null);
    }
});
test('same-time comparisons count at most one eligible earlier reading per day across year boundaries',()=>{
    const row=(date,time,total)=>({date,time,total});
    const rows=[
        row('2026-12-03','12:00:00',999),row('2026-12-26','11:59:59',999),
        row('2026-12-27','11:00:00',0),row('2027-01-01','10:59:59',999),
        row('2027-01-02','11:01:00',30),row('2027-01-02','11:59:58–11:59:59',50),
        row('2027-01-02','12:00:01',100),data
    ];
    const result=comparePersonalDays(rows,data.date,data);
    assert.equal(result.latest.size,5);
    assert.equal(result.latest.get(1).total,100,'log shows last reading even when too late for comparison');
    assert.equal(result.yesterday.total,50);
    assert.equal(result.count,2);
    assert.equal(result.average('total'),25);
    assert.equal(comparePersonalDays(rows,data.date,null).average('total'),null);
});
