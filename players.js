// Player data storage with localStorage persistence
let players = JSON.parse(localStorage.getItem('kiseiPlayers')) || [];
let skinViewers = [];

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
    // Toggle add player form
    const addPlayerBtn = document.getElementById('add-player-btn');
    const formContainer = document.getElementById('add-player-form-container');
    
    if (addPlayerBtn && formContainer) {
        addPlayerBtn.addEventListener('click', () => {
            formContainer.style.display = formContainer.style.display === 'none' ? 'block' : 'none';
            addPlayerBtn.innerHTML = formContainer.style.display === 'none' 
                ? '<i class="fas fa-plus"></i> Add New Player' 
                : '<i class="fas fa-arrow-left"></i> Cancel';
        });
        
        // Empty state button
        document.getElementById('add-player-btn-empty')?.addEventListener('click', () => {
            addPlayerBtn.click();
        });
    }
    
    // Handle form submission
    const addPlayerForm = document.getElementById('add-player-form');
    if (addPlayerForm) {
        addPlayerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const nameInput = document.getElementById('player-name');
            const fileInput = document.getElementById('skin-file');
            
            const name = nameInput.value.trim();
            const skinFile = fileInput.files[0];
            
            if (!name) {
                alert('Please enter a username');
                return;
            }
            
            if (!skinFile) {
                alert('Please select a skin file');
                return;
            }
            
            // Validate file type
            if (!skinFile.type.match('image/png')) {
                alert('Please upload a PNG file (Minecraft skins must be PNG format)');
                return;
            }
            
            // Validate file size
            if (skinFile.size > 500000) {
                alert('File too large. Minecraft skins should be under 500KB');
                return;
            }
            
            // Read file as data URL
            const reader = new FileReader();
            reader.onload = function(event) {
                addPlayer(name, event.target.result);
                
                // Reset form and hide container
                addPlayerForm.reset();
                formContainer.style.display = 'none';
                addPlayerBtn.innerHTML = '<i class="fas fa-plus"></i> Add New Player';
                
                // Save to localStorage
                localStorage.setItem('kiseiPlayers', JSON.stringify(players));
                
                alert(`Player ${name} added successfully!`);
            };
            reader.readAsDataURL(skinFile);
        });
    }
    
    // Initial render
    renderPlayers();
});

// Add new player
function addPlayer(name, skinUrl) {
    const playerId = Date.now().toString(36) + Math.random().toString(36).substr(2);
    
    players.unshift({ 
        id: playerId, 
        name: name, 
        skinUrl: skinUrl,
        dateAdded: new Date().toISOString()
    });
    
    renderPlayers();
}

// Render all players with 3D skin viewers
function renderPlayers() {
    const playersGrid = document.getElementById('players-grid');
    if (!playersGrid) return;
    
    // Clear existing viewers and dispose resources properly
    skinViewers.forEach(viewer => {
        try {
            if (viewer.controls) viewer.controls.dispose();
            if (viewer.renderer) viewer.renderer.dispose();
            if (viewer.scene) {
                viewer.scene.traverse(object => {
                    if (object.geometry) object.geometry.dispose();
                    if (object.material) {
                        if (Array.isArray(object.material)) {
                            object.material.forEach(material => {
                                if (material.map) material.map.dispose();
                                material.dispose();
                            });
                        } else {
                            if (object.material.map) object.material.map.dispose();
                            object.material.dispose();
                        }
                    }
                });
            }
        } catch (e) {
            console.warn('Error disposing viewer:', e);
        }
    });
    skinViewers = [];
    
    // Clear grid
    playersGrid.innerHTML = '';
    
    // Show empty state if no players
    if (players.length === 0) {
        playersGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-users" style="font-size: 3rem; margin-bottom: 15px; opacity: 0.7; color: var(--grass-green);"></i>
                <p style="font-size: 1.2rem; color: #aaa; margin-bottom: 20px;">No players added yet. Be the first to upload your skin!</p>
                <button id="add-player-btn-empty" class="btn btn-primary" style="padding: 10px 25px;">
                    <i class="fas fa-plus"></i> Add Your Skin
                </button>
            </div>
        `;
        
        document.getElementById('add-player-btn-empty')?.addEventListener('click', () => {
            document.getElementById('add-player-btn').click();
        });
        
        return;
    }
    
    // Render each player
    players.forEach((player) => {
        const playerCard = document.createElement('div');
        playerCard.className = 'player-card';
        playerCard.innerHTML = `
            <div class="skin-container">
                <canvas class="skin-3d" id="skin-canvas-${player.id}"></canvas>
                <div class="skin-loading" id="loading-${player.id}">
                    <i class="fas fa-spinner fa-spin"></i>
                </div>
            </div>
            <h3 class="player-name">${escapeHtml(player.name)}</h3>
            <div class="player-date">Added: ${new Date(player.dateAdded).toLocaleDateString()}</div>
            <button class="btn-remove" data-id="${player.id}">
                <i class="fas fa-trash"></i> Remove
            </button>
        `;
        playersGrid.appendChild(playerCard);
        
        // Initialize skin viewer after short delay to ensure canvas is in DOM
        setTimeout(() => {
            initSkinViewer(player.id, player.skinUrl);
        }, 100);
    });
    
    // Add remove button event listeners
    document.querySelectorAll('.btn-remove').forEach(button => {
        button.addEventListener('click', (e) => {
            const playerId = e.currentTarget.getAttribute('data-id');
            if (confirm('Are you sure you want to remove this player?')) {
                players = players.filter(player => player.id !== playerId);
                localStorage.setItem('kiseiPlayers', JSON.stringify(players));
                renderPlayers();
            }
        });
    });
}

// Initialize a single skin viewer
function initSkinViewer(playerId, skinUrl) {
    const canvas = document.getElementById(`skin-canvas-${playerId}`);
    const loadingEl = document.getElementById(`loading-${playerId}`);
    
    if (!canvas) {
        console.error(`Canvas not found for player ${playerId}`);
        return;
    }
    
    try {
        // Create skin viewer using CORRECT global namespace
        const skinViewer = new skinview3d.SkinViewer({
            canvas: canvas,
            width: 150,
            height: 200,
            skin: null, // Will load below
            fov: 50
        });
        
        // Add idle animation (CORRECT API)
        const idleAnim = new skinview3d.IdleAnimation();
        skinViewer.animations.add(idleAnim);
        idleAnim.speed = 0.8;
        idleAnim.play();
        
        // Set camera position
        skinViewer.camera.position.set(0, 0, 3.5);
        skinViewer.camera.lookAt(0, 0, 0);
        
        // Add subtle rotation animation
        let rotation = 0;
        const animate = () => {
            rotation += 0.003;
            skinViewer.model.rotation.y = Math.sin(rotation) * 0.3;
            requestAnimationFrame(animate);
        };
        animate();
        
        // Load skin with error handling
        skinViewer.loadSkin(skinUrl)
            .then(() => {
                if (loadingEl) loadingEl.style.display = 'none';
                skinViewers.push(skinViewer);
            })
            .catch(error => {
                console.error(`Failed to load skin for player ${playerId}:`, error);
                if (loadingEl) {
                    loadingEl.innerHTML = '<i class="fas fa-exclamation-triangle" style="color: var(--warning);"></i><div class="error-text">Load Failed</div>';
                }
                // Fallback to default Steve skin
                skinViewer.loadSkin('https://crafatar.com/skins/_steve').catch(() => {
                    if (loadingEl) loadingEl.innerHTML = '<i class="fas fa-user"></i><div class="error-text">Default</div>';
                });
            });
    } catch (error) {
        console.error('Error initializing skin viewer:', error);
        if (loadingEl) {
            loadingEl.innerHTML = '<i class="fas fa-exclamation-triangle" style="color: var(--warning);"></i><div class="error-text">Error</div>';
        }
    }
}

// Helper to prevent XSS
function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}