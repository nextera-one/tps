'use strict';
const form=document.getElementById('coordinate-form');
const status=document.getElementById('demo-status');
form.addEventListener('submit',event=>{
  event.preventDefault();
  const input=document.getElementById('coordinate').value.trim();
  try {
    const parsed=TPS.TPS.parse(input);
    const id=TPS.TPSUID7RB.encodeBinaryB64(input);
    const decoded=TPS.TPSUID7RB.decodeBinaryB64(id);
    document.getElementById('parsed-output').textContent=JSON.stringify(parsed,null,2);
    document.getElementById('uid-output').textContent=JSON.stringify({id,decoded},null,2);
    status.textContent='Parsed and encoded locally. No network request was made.';
  } catch(error) {
    document.getElementById('parsed-output').textContent='No parsed result.';
    document.getElementById('uid-output').textContent='No encoded result.';
    status.textContent='Unable to process this coordinate: '+error.message;
  }
});
status.textContent='Ready. Submit a TPS coordinate to inspect it.';
