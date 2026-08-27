import './style.css';
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { TrackballControls } from 'three/addons/controls/TrackballControls.js';

const GOOGLE_CLIENT_ID = '82776829013-fgvscmf1loagou2ij63mqn1i1m4gm7dh.apps.googleusercontent.com';
const SPREADSHEET_ID = '1ZD40HRnK_5kbW2pX45eOkV_bjykkFzcy6k-TWi1_XIs'; 

let camera, scene, renderer, controls;
const objects = [];
const targets = { table: [], sphere: [], helix: [], grid: [], pyramid: [] };
let globalData = [];
let currentLayout = 'table';

const mockData = Array.from({ length: 200 }, (_, i) => ({
  id: i + 1,
  name: `User ${i + 1}`,
  interest: ['Tech', 'Design', 'Finance', 'Art'][i % 4],
  netWorth: Math.floor(Math.random() * 300000),
  country: 'MY',
  age: 20 + (i % 30),
  photo: ''
}));

globalData = mockData;
init(mockData);
animate();
setupGoogleAuth();
setupSearchAndModal();

function init(data) {
  if (!scene) {
    scene = new THREE.Scene();
  } else {
    while (scene.children.length > 0) {
      scene.remove(scene.children[0]);
    }
  }

  objects.length = 0;
  targets.table = [];
  targets.sphere = [];
  targets.helix = [];
  targets.grid = [];
  targets.pyramid = [];

  if (!camera) {
    camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 10000);
    camera.position.z = 3000;
  }

  for (let i = 0; i < data.length; i++) {
    const item = data[i];

    const element = document.createElement('div');
    element.className = 'element';

    if (item.netWorth < 100000) {
      element.classList.add('red');
    } else if (item.netWorth <= 200000) {
      element.classList.add('orange');
    } else {
      element.classList.add('green');
    }

    element.innerHTML = `
      <div class="number">${item.country || ''} ${item.age ? '• ' + item.age + 'y/o' : ''}</div>
      <div class="avatar">
        ${item.photo ? `<img src="${item.photo}" onerror="this.style.display='none'" />` : ''}
      </div>
      <div class="symbol">${item.name}</div>
      <div class="details">${item.interest}<br>$${Number(item.netWorth).toLocaleString()}</div>
    `;

    element.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const startX = e.clientX;
      const startY = e.clientY;

      const onPointerUp = (upEvent) => {
        window.removeEventListener('pointerup', onPointerUp);
        const moveX = Math.abs(upEvent.clientX - startX);
        const moveY = Math.abs(upEvent.clientY - startY);

        if (moveX < 5 && moveY < 5) {
          openModal(item);
        }
      };

      window.addEventListener('pointerup', onPointerUp);
    });

    const objectCSS = new CSS3DObject(element);
    objectCSS.position.x = Math.random() * 4000 - 2000;
    objectCSS.position.y = Math.random() * 4000 - 2000;
    objectCSS.position.z = Math.random() * 4000 - 2000;
    scene.add(objectCSS);
    objects.push(objectCSS);

    const objectTable = new THREE.Object3D();
    const col = i % 20;
    const row = Math.floor(i / 20);
    objectTable.position.x = col * 140 - 1330;
    objectTable.position.y = -(row * 180) + 800;
    targets.table.push(objectTable);
  }

  const vector = new THREE.Vector3();
  for (let i = 0, l = objects.length; i < l; i++) {
    const phi = Math.acos(-1 + (2 * i) / l);
    const theta = Math.sqrt(l * Math.PI) * phi;
    const objectSphere = new THREE.Object3D();
    objectSphere.position.setFromSphericalCoords(800, phi, theta);
    vector.copy(objectSphere.position).multiplyScalar(2);
    objectSphere.lookAt(vector);
    targets.sphere.push(objectSphere);
  }

  for (let i = 0, l = objects.length; i < l; i++) {
    const strand = i % 2; 
    const pairIndex = Math.floor(i / 2);

    const phi = pairIndex * 0.22 + (strand * Math.PI);
    const y = -(pairIndex * 28) + 1200;

    const objectHelix = new THREE.Object3D();
    objectHelix.position.setFromCylindricalCoords(950, phi, y);

    vector.x = objectHelix.position.x * 2;
    vector.y = objectHelix.position.y;
    vector.z = objectHelix.position.z * 2;
    objectHelix.lookAt(vector);

    targets.helix.push(objectHelix);
  }

  for (let i = 0; i < objects.length; i++) {
    const objectGrid = new THREE.Object3D();
    objectGrid.position.x = (i % 5) * 400 - 800;
    objectGrid.position.y = -(Math.floor(i / 5) % 4) * 400 + 600;
    objectGrid.position.z = Math.floor(i / 20) * 400 - 1800;
    targets.grid.push(objectGrid);
  }

  const numCards = objects.length;
  const cardsPerFace = Math.ceil(numCards / 4);

  const radius = 1300;
  const topY = 1200;
  const baseY = -600;

  const topVertex = new THREE.Vector3(0, topY, 0);
  const baseVertices = [
    new THREE.Vector3(radius * Math.cos(0), baseY, radius * Math.sin(0)),
    new THREE.Vector3(radius * Math.cos((2 * Math.PI) / 3), baseY, radius * Math.sin((2 * Math.PI) / 3)),
    new THREE.Vector3(radius * Math.cos((4 * Math.PI) / 3), baseY, radius * Math.sin((4 * Math.PI) / 3))
  ];

  const faces = [
    [topVertex, baseVertices[0], baseVertices[1]],
    [topVertex, baseVertices[1], baseVertices[2]],
    [topVertex, baseVertices[2], baseVertices[0]],
    [baseVertices[0], baseVertices[2], baseVertices[1]]
  ];

  for (let f = 0; f < 4; f++) {
    const [vA, vB, vC] = faces[f];
    const faceStartIndex = f * cardsPerFace;
    const faceEndIndex = Math.min((f + 1) * cardsPerFace, numCards);
    const faceCardsCount = faceEndIndex - faceStartIndex;

    const side1 = new THREE.Vector3().subVectors(vB, vA);
    const side2 = new THREE.Vector3().subVectors(vC, vA);
    const normal = new THREE.Vector3().crossVectors(side1, side2).normalize();

    let numRows = 1;
    while ((numRows * (numRows + 1)) / 2 < faceCardsCount) {
      numRows++;
    }

    let cardInFace = 0;
    for (let r = 0; r < numRows; r++) {
      const rowCount = r + 1;
      const vRowStart = new THREE.Vector3().lerpVectors(vA, vB, r / Math.max(1, numRows - 1));
      const vRowEnd = new THREE.Vector3().lerpVectors(vA, vC, r / Math.max(1, numRows - 1));

      for (let c = 0; c < rowCount; c++) {
        const globalIdx = faceStartIndex + cardInFace;
        if (globalIdx >= numCards) break;

        const pos = new THREE.Vector3().lerpVectors(
          vRowStart,
          vRowEnd,
          rowCount === 1 ? 0.5 : c / (rowCount - 1)
        );

        const objectPyramid = new THREE.Object3D();
        objectPyramid.position.copy(pos);

        const targetLook = new THREE.Vector3().addVectors(pos, normal);
        objectPyramid.lookAt(targetLook);

        targets.pyramid[globalIdx] = objectPyramid;
        cardInFace++;
      }
    }
  }

  if (!renderer) {
    renderer = new CSS3DRenderer();
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.getElementById('container').appendChild(renderer.domElement);

    controls = new TrackballControls(camera, renderer.domElement);
    controls.minDistance = 500;
    controls.maxDistance = 6000;
    controls.addEventListener('change', render);

    document.getElementById('table').onclick = () => { currentLayout = 'table'; resetCamera(); transform(targets.table, 1000); };
    document.getElementById('sphere').onclick = () => { currentLayout = 'sphere'; resetCamera(); transform(targets.sphere, 1000); };
    document.getElementById('helix').onclick = () => { currentLayout = 'helix'; resetCamera(); transform(targets.helix, 1000); };
    document.getElementById('grid').onclick = () => { currentLayout = 'grid'; resetCamera(); transform(targets.grid, 1000); };
    document.getElementById('pyramid').onclick = () => { currentLayout = 'pyramid'; resetCamera(); transform(targets.pyramid, 1000); };

    window.addEventListener('resize', onWindowResize);
  }

  transform(targets[currentLayout] || targets.table, 1000);
}

function transform(target, duration) {
  const startPositions = objects.map(obj => obj.position.clone());
  const startRotations = objects.map(obj => obj.rotation.clone());
  const startTime = performance.now();

  function updateAnimation(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);

    for (let i = 0; i < objects.length; i++) {
      if (!target[i]) continue;
      objects[i].position.lerpVectors(startPositions[i], target[i].position, ease);
      objects[i].rotation.x = startRotations[i].x + (target[i].rotation.x - startRotations[i].x) * ease;
      objects[i].rotation.y = startRotations[i].y + (target[i].rotation.y - startRotations[i].y) * ease;
      objects[i].rotation.z = startRotations[i].z + (target[i].rotation.z - startRotations[i].z) * ease;
    }

    render();

    if (progress < 1) {
      requestAnimationFrame(updateAnimation);
    }
  }

  requestAnimationFrame(updateAnimation);
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  render();
}

function animate() {
  requestAnimationFrame(animate);
  if (controls) controls.update();
}

function render() {
  renderer.render(scene, camera);
}

function resetCamera() {
  if (!camera || !controls) return;
  camera.position.set(0, 200, 2600);
  camera.up.set(0, 1, 0);
  controls.target.set(0, 0, 0);
  controls.update();
}

async function fetchSheetData(accessToken) {
  const sheetName = 'Data Template'; 
  const range = `${sheetName}!A2:F`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${encodeURIComponent(range)}`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const result = await res.json();

    if (result.error) {
      console.error('Google API Error:', result.error);
      alert(`Failed to read the table: ${result.error.message}`);
      return;
    }

    if (result.values) {
      globalData = result.values.map((row, i) => {
        const netWorthRaw = row[5] ? row[5].replace(/[^0-9.-]+/g, '') : '0';

        return {
          id: i + 1,
          name: row[0] || 'Unknown',
          photo: row[1] || '',
          age: row[2] || '',
          country: row[3] || '',
          interest: row[4] || '',
          netWorth: parseFloat(netWorthRaw) || 0
        };
      });
      init(globalData);
    }
  } catch (err) {
    console.error('Failed to fetch Google Sheet data:', err);
  }
}

function setupGoogleAuth() {
  const loginBtn = document.getElementById('btn-login');
  loginBtn.onclick = () => {
    if (!window.google) return alert('Google SDK is still loading. Please try again.');
    
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
      callback: (response) => {
        if (response.access_token) {
          document.getElementById('login-overlay').style.display = 'none';
          fetchSheetData(response.access_token);
        }
      },
    });
    client.requestAccessToken();
  };
}

function setupSearchAndModal() {
  const searchInput = document.getElementById('search-input');
  searchInput.addEventListener('input', (e) => {
    const keyword = e.target.value.toLowerCase().trim();
    if (!keyword) {
      init(globalData);
      return;
    }

    const filtered = globalData.filter(item => 
      item.name.toLowerCase().includes(keyword) ||
      item.country.toLowerCase().includes(keyword) ||
      item.interest.toLowerCase().includes(keyword)
    );

    init(filtered);
  });

  const modalClose = document.getElementById('modal-close');
  const modal = document.getElementById('detail-modal');
  modalClose.onclick = () => modal.style.display = 'none';
  modal.onclick = (e) => {
    if (e.target === modal) modal.style.display = 'none';
  };
}

function openModal(item) {
  const modal = document.getElementById('detail-modal');
  document.getElementById('modal-img').src = item.photo || '';
  document.getElementById('modal-name').innerText = item.name;
  document.getElementById('modal-meta').innerText = `Country: ${item.country || 'N/A'} | Age: ${item.age || 'N/A'}`;
  document.getElementById('modal-interest').innerText = `Interest: ${item.interest || 'N/A'}`;
  document.getElementById('modal-networth').innerText = `Net Worth: $${Number(item.netWorth).toLocaleString()}`;
  modal.style.display = 'flex';
}