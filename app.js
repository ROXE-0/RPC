// Elements
const rpcUrlEl = document.getElementById('rpcUrl');
const addressEl = document.getElementById('address');
const checkBtn = document.getElementById('checkBtn');
const clearBtn = document.getElementById('clearBtn');
const btnSpinner = document.getElementById('btnSpinner');
const btnText = document.getElementById('btnText');
const messageEl = document.getElementById('message');
const balanceEl = document.getElementById('balance');

// Utility: show/hide spinner
function setLoading(loading) {
  if (loading) {
    btnSpinner.classList.remove('hidden');
    btnText.textContent = 'Checking...';
    checkBtn.disabled = true;
    checkBtn.classList.add('opacity-80', 'cursor-not-allowed');
  } else {
    btnSpinner.classList.add('hidden');
    btnText.textContent = 'Check Balance';
    checkBtn.disabled = false;
    checkBtn.classList.remove('opacity-80', 'cursor-not-allowed');
  }
}

// Basic address validation per requirement: 42 chars, starts with 0x, hex
function isValidAddress(addr) {
  return /^0x[a-fA-F0-9]{40}$/.test(addr);
}

// Convert hex wei to Ether string with 4 decimal places using BigInt math
function formatWeiHexToEth(hexWei) {
  // Remove optional 0x prefix
  if (typeof hexWei !== 'string') throw new Error('Invalid hex input');
  const h = hexWei.startsWith('0x') ? hexWei.slice(2) : hexWei;
  // Parse to BigInt (wei is integer)
  const wei = BigInt('0x' + h);

  const WEI_PER_ETH = 10n ** 18n;
  const integerPart = wei / WEI_PER_ETH; // BigInt integer ether
  let remainder = wei % WEI_PER_ETH; // BigInt remainder in wei

  // We need 4 decimal places with proper rounding.
  // Extract the first 5 decimal digits of the fractional part (for rounding)
  const fracStr18 = remainder.toString().padStart(18, '0'); // 18-digit fractional string
  const firstFour = fracStr18.slice(0, 4);
  const fifth = parseInt(fracStr18[4] || '0', 10);

  // Round the 4th digit if the fifth digit >= 5
  let roundedFour = firstFour;
  if (fifth >= 5) {
    // Increment the 4-digit string with carry
    let carry = 1;
    let arr = roundedFour.split('').map(c => parseInt(c, 10));
    for (let i = arr.length - 1; i >= 0 && carry; i--) {
      const sum = arr[i] + carry;
      arr[i] = sum % 10;
      carry = Math.floor(sum / 10);
    }
    roundedFour = arr.join('');
    if (carry) {
      // All fractional digits rolled over, increment integerPart
      return (integerPart + 1n).toString() + '.0000';
    }
  }

  // Ensure 4 digits with leading zeros
  roundedFour = roundedFour.padStart(4, '0');

  return integerPart.toString() + '.' + roundedFour;
}

async function checkBalance() {
  messageEl.textContent = '';
  balanceEl.textContent = '—';

  const rpc = rpcUrlEl.value.trim();
  const address = addressEl.value.trim();

  // Validate RPC URL (basic)
  try {
    new URL(rpc);
  } catch (err) {
    messageEl.textContent = 'Invalid RPC URL.';
    return;
  }

  if (!isValidAddress(address)) {
    messageEl.textContent = 'Invalid wallet address. Must be 0x followed by 40 hex chars.';
    return;
  }

  setLoading(true);

  // Construct JSON-RPC payload as specified
  const payload = {
    jsonrpc: '2.0',
    method: 'eth_getBalance',
    params: [address, 'latest'],
    id: 1
  };

  try {
    const resp = await fetch(rpc, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!resp.ok) {
      throw new Error(`Network response not OK: ${resp.status} ${resp.statusText}`);
    }

    const data = await resp.json();

    // JSON-RPC parsing: check for 'result' or 'error' per JSON-RPC 2.0
    // If `data.error` exists, the RPC returned an error object. Otherwise, `data.result` should contain the hex balance.
    if (data.error) {
      throw new Error(data.error.message || 'RPC error');
    }

    if (!data.result) {
      throw new Error('No result returned for that address (maybe address does not exist on this chain).');
    }

    // data.result is a hex string like '0x38d7ea4c68000'
    // Convert hex wei to Ether string with 4 decimals
    const ethStr = formatWeiHexToEth(data.result);

    balanceEl.textContent = ethStr;
    messageEl.textContent = '';

  } catch (err) {
    // Show user-friendly error messages
    messageEl.textContent = `Error: ${err.message}`;
    balanceEl.textContent = '—';
  } finally {
    setLoading(false);
  }
}

checkBtn.addEventListener('click', checkBalance);
clearBtn.addEventListener('click', () => {
  rpcUrlEl.value = 'https://cloudflare-eth.com';
  addressEl.value = '';
  messageEl.textContent = '';
  balanceEl.textContent = '—';
});
