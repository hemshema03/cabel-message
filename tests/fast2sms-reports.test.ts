import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canApplyReport,reportStatus} from '../lib/fast2sms-reports';

test('matches Fast2SMS reports by recipient and request ID',()=>{
 const report={success:true,data:[{type:'status_update',fast2sms_request_id:'W123',recipient_id:'919876543210',status:'read'},{type:'status_update',fast2sms_request_id:'W123',mobile:919876543211,status:'failed'}]};
 assert.equal(reportStatus(report,'W123','9876543210'),'READ');
 assert.equal(reportStatus(report,'W123','919876543211'),'FAILED');
 assert.equal(reportStatus(report,'W999','9876543210'),null);
 assert.equal(reportStatus(report,'W123','9876543212'),null);
 assert.equal(reportStatus({success:false,data:report.data},'W123','9876543210'),null);
 assert.equal(reportStatus({success:true,data:[{mobile:'919876543210',status:'pending'}]},'W123','9876543210'),'PENDING');
});

test('does not regress delivery or read status',()=>{
 assert.equal(canApplyReport('SENT','FAILED'),true);
 assert.equal(canApplyReport('SENT','PENDING'),true);
 assert.equal(canApplyReport('PENDING','SENT'),true);
 assert.equal(canApplyReport('DELIVERED','PENDING'),false);
 assert.equal(canApplyReport('FAILED','READ'),true);
 assert.equal(canApplyReport('DELIVERED','FAILED'),false);
 assert.equal(canApplyReport('READ','DELIVERED'),false);
 assert.equal(canApplyReport('UNKNOWN','SENT'),false);
});
