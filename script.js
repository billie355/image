document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const uploadBtn = document.getElementById('uploadBtn');
    const imageInput = document.getElementById('imageInput');
    const dropZone = document.getElementById('dropZone');
    const collageContainer = document.getElementById('collageContainer');
    const downloadBtn = document.getElementById('downloadBtn');
    const layoutSelect = document.getElementById('layoutSelect');
    const ratioSelect = document.getElementById('ratioSelect');
    const fileCountLabel = document.getElementById('fileCount');

    // Style elements
    const bgColorInput = document.getElementById('bgColorInput');
    const borderSizeInput = document.getElementById('borderSizeInput');

    // Edit Modal Elements
    const editModal = document.getElementById('editModal');
    const imageToEdit = document.getElementById('imageToEdit');
    const closeModalBtn = document.getElementById('closeModal');
    const cancelEditBtn = document.getElementById('cancelEdit');
    const saveEditBtn = document.getElementById('saveEdit');

    // State
    let uploadedImages = []; // Array of div elements
    let currentCropper = null;
    let currentEditImg = null;

    // --- Modal Logic ---
    function closeEditModal() {
        if(editModal) editModal.classList.remove('show');
        if (currentCropper) {
            currentCropper.destroy();
            currentCropper = null;
        }
        currentEditImg = null;
    }

    if(closeModalBtn) closeModalBtn.addEventListener('click', closeEditModal);
    if(cancelEditBtn) cancelEditBtn.addEventListener('click', closeEditModal);

    if(saveEditBtn) saveEditBtn.addEventListener('click', () => {
        if (currentCropper && currentEditImg) {
            try {
                const canvas = currentCropper.getCroppedCanvas();
                // Update the image source
                currentEditImg.src = canvas.toDataURL();
                closeEditModal();
            } catch (e) {
                console.error("Crop failed:", e);
                alert("Failed to save crop.");
            }
        }
    });

    // --- Event Listeners ---

    // File Input Trigger
    if(uploadBtn) {
        uploadBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if(imageInput) imageInput.click();
        });
    }

    if(dropZone) {
        dropZone.addEventListener('click', () => {
            if(imageInput) imageInput.click();
        });

        // Drag & Drop
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            }, false);
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
        });

        dropZone.addEventListener('drop', handleDrop, false);
    }

    if(imageInput) {
        imageInput.addEventListener('change', (e) => {
            handleFiles(e.target.files);
            // Reset input so same files can be selected again if needed
            imageInput.value = '';
        });
    }
    
    // Empty state click trigger
    const emptyStateFunc = () => {
        if(imageInput) imageInput.click();
    };
    // Attach to existing empty state if present on load
    const initialEmptyState = collageContainer.querySelector('.empty-state');
    if(initialEmptyState) {
        initialEmptyState.style.cursor = 'pointer';
        initialEmptyState.addEventListener('click', emptyStateFunc);
    }

    // Layout Changes
    if(layoutSelect) layoutSelect.addEventListener('change', updateCollageLayout);
    if(ratioSelect) ratioSelect.addEventListener('change', updateCollageLayout);
    
    // Style Changes
    if(bgColorInput) {
        bgColorInput.addEventListener('input', (e) => {
            collageContainer.style.backgroundColor = e.target.value;
        });
    }
    if(borderSizeInput) {
        borderSizeInput.addEventListener('input', (e) => {
            const size = e.target.value + 'px';
            collageContainer.style.gap = size;
            collageContainer.style.padding = size;
        });
    }

    if(downloadBtn) downloadBtn.addEventListener('click', downloadCollage);

    // --- Core Functions ---

    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    }

    function handleFiles(files) {
        if (files.length > 0) {
            // Remove empty state if present
            const emptyState = collageContainer.querySelector('.empty-state');
            if (emptyState) {
                collageContainer.innerHTML = '';
                uploadedImages = []; // Reset logic if starting fresh from empty state
            }

            const fileArray = Array.from(files).filter(file => file.type.startsWith('image/'));
            
            fileArray.forEach(file => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    addImageToCollage(e.target.result);
                };
                reader.readAsDataURL(file);
            });
        }
    }

    function addImageToCollage(imgSrc) {
        const div = document.createElement('div');
        div.className = 'collage-item';
        div.draggable = true; // Make it draggable

        const img = document.createElement('img');
        img.src = imgSrc;
        img.className = 'collage-image'; // Styling class
        
        div.appendChild(img);

        // Edit Button (Crop)
        const editBtn = document.createElement('button');
        editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editBtn.className = 'overlay-btn edit-btn';
        editBtn.title = 'Edit / Crop';
        editBtn.onclick = (e) => {
            e.stopPropagation(); // Stop drag start
            currentEditImg = img;
            if(imageToEdit) {
                imageToEdit.src = img.src;
                if(editModal) editModal.classList.add('show');
                // Init Cropper with small delay to ensure modal visibility
                setTimeout(() => {
                    if(currentCropper) currentCropper.destroy();
                    currentCropper = new Cropper(imageToEdit, {
                        viewMode: 1,
                        autoCropArea: 1,
                        background: false
                    });
                }, 50);
            }
        };

        // Delete Button
        const delBtn = document.createElement('button');
        delBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        delBtn.className = 'overlay-btn delete-btn';
        delBtn.title = 'Remove';
        delBtn.onclick = (e) => {
            e.stopPropagation(); // Stop drag start
            div.remove();
            uploadedImages = uploadedImages.filter(item => item !== div);
            updateFileCount();
            updateCollageLayout();
        };

        div.appendChild(editBtn);
        div.appendChild(delBtn);

        // Drag Events
        div.addEventListener('dragstart', handleDragStart);
        div.addEventListener('dragover', handleDragOver);
        div.addEventListener('drop', handleDropSwap);
        div.addEventListener('dragend', handleDragEnd);

        collageContainer.appendChild(div);
        uploadedImages.push(div);
        
        updateFileCount();
        updateCollageLayout(); // Update immediately
    }

    function updateFileCount() {
        if(fileCountLabel) {
            fileCountLabel.textContent = `${uploadedImages.length} photos in collage`;
        }
    }

    function updateCollageLayout() {
        if (!collageContainer) return;

        const layout = layoutSelect ? layoutSelect.value : 'layout-auto';
        const ratio = ratioSelect ? ratioSelect.value : 'ratio-sq';
        const count = uploadedImages.length;

        // Apply container classes
        collageContainer.className = `collage-container ${layout} ${ratio}`;
        
        // Reset explicit styles to let CSS classes take over, unless overwritten below
        collageContainer.style.gridTemplateColumns = '';
        collageContainer.style.gridTemplateRows = '';
        
        // Reset item spans
        uploadedImages.forEach(item => {
            item.style.gridColumn = '';
            item.style.gridRow = '';
        });

        if (count === 0) return;

        // --- Layout Logic ---
        let columns = 1;

        if (layout === 'layout-auto') {
            // Aesthetic Auto Logic
            if (count === 1) columns = 1;
            else if (count === 2) columns = 2; // Side by side
            else if (count === 3) columns = 2; // 2x2 with one spanning
            else if (count === 4) columns = 2; // 2x2
            else if (count <= 6) columns = 3; 
            else if (count <= 9) columns = 3;
            else columns = 4;
            
            // Set Columns
            collageContainer.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;

            // Special Spanning for Auto
            if (count === 3) {
                // Item 0 spans 2 rows in col 1? Or simple wrap?
                // Let's make Item 0 big:
                uploadedImages[0].style.gridRow = 'span 2';
            }
            if (count === 5) {
                // 6 cols underlying grid for 2-top 3-bottom
                collageContainer.style.gridTemplateColumns = 'repeat(6, 1fr)';
                uploadedImages[0].style.gridColumn = 'span 3';
                uploadedImages[1].style.gridColumn = 'span 3';
                uploadedImages[2].style.gridColumn = 'span 2';
                uploadedImages[3].style.gridColumn = 'span 2';
                uploadedImages[4].style.gridColumn = 'span 2';
                // Recalc columns for row calc
                columns = 6; 
            }
            if (count === 7) {
                // 3 cols. Last item spans 3
                uploadedImages[6].style.gridColumn = 'span 3';
            }
             if (count === 8) {
                // 3 cols. Last 2 span 1.5? No, too complex.
                // Just let them flow 3, 3, 2.
                // Center the last 2?
                // span all (2 items span 3 cols?) -> 1.5fr not valid in span.
                // Let's keep default grid.
            }
        
        } else {
            // Fixed Column Layouts
            if (layout === 'layout-2-cols') columns = 2;
            if (layout === 'layout-3-cols') columns = 3;
            if (layout === 'layout-4-cols') columns = 4;
            if (layout === 'layout-mosaic') columns = 4;

            collageContainer.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;

            // Handle leftovers for fixed layouts to fill gaps
            const remainder = count % columns;
            if (remainder !== 0) {
                const emptySlots = columns - remainder;
                // Make the last item span the empty slots
                uploadedImages[count - 1].style.gridColumn = `span ${1 + emptySlots}`;
            }
        }

        // --- ROW HEIGHT CALCULATION (CRITICAL for aspect ratio) ---
        // We force rows to stretch to fill the container height absolutely.
        // Assuming the container height is fixed by aspect-ratio.
        
        if (layout === 'layout-mosaic') {
             // Mosaic relies on dense packing, let rows be auto or fixed count?
             // If we want it to fill height, we need template-rows.
             // But mosaic is unpredictable. Let's try 4 rows.
              collageContainer.style.gridTemplateRows = 'repeat(4, 1fr)';
        } else {
             // Standard Grid
             // How many rows do we effectively have?
             // Simple grid: ceil(count / columns)
             // But for span-based auto layouts (like count=3, count=5), we have visual rows.
             
             let visualRows = Math.ceil(count / columns);
             
             // Override for special auto cases
             if (layout === 'layout-auto') {
                 if (count === 3) visualRows = 2;
                 if (count === 5) visualRows = 2;
             }

             if (visualRows > 0) {
                 collageContainer.style.gridTemplateRows = `repeat(${visualRows}, 1fr)`;
             }
        }
    }

    // --- Drag & Drop Logic ---
    let dragSrcEl = null;

    function handleDragStart(e) {
        dragSrcEl = this;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', this.innerHTML);
        this.classList.add('dragging');
    }

    function handleDragOver(e) {
        if (e.preventDefault) e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        this.classList.add('drag-over');
        return false;
    }

    function handleDragEnd(e) {
        uploadedImages.forEach(item => {
            item.classList.remove('dragging');
            item.classList.remove('drag-over');
        });
    }

    function handleDropSwap(e) {
        if (e.stopPropagation) e.stopPropagation();
        this.classList.remove('drag-over');

        if (dragSrcEl !== this) {
            // DOM Swap
            const allItems = Array.from(collageContainer.children);
            const idxA = allItems.indexOf(dragSrcEl);
            const idxB = allItems.indexOf(this);

            if (idxA < idxB) {
                this.parentNode.insertBefore(dragSrcEl, this.nextSibling);
            } else {
                this.parentNode.insertBefore(dragSrcEl, this);
            }

            // Sync Array
            uploadedImages = Array.from(collageContainer.querySelectorAll('.collage-item'));
            
            // Re-apply Layout (Important!)
            updateCollageLayout();
        }
        return false;
    }

    // --- Download ---
    function downloadCollage() {
        if (uploadedImages.length === 0) {
            alert('Please add photos first!');
            return;
        }

        const originalText = downloadBtn.innerHTML;
        downloadBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        
        // Hide UI elements in collage during capture (edit/delete buttons)
        collageContainer.classList.add('capturing');

        // Fix: Explicitly calculate height pixel value before capture
        // html2canvas sometimes struggles with aspect-ratio or % height on mobile
        const originalWidth = collageContainer.style.width;
        const originalHeight = collageContainer.style.height;
        
        // Temporarily lock size to ensure correct aspect ratio
        const rect = collageContainer.getBoundingClientRect();
        const currentWidth = rect.width;
        let targetHeight = currentWidth; // Default square

        const ratioVal = ratioSelect ? ratioSelect.value : 'ratio-sq';
        if (ratioVal === 'ratio-43') targetHeight = (currentWidth / 4) * 3;
        else if (ratioVal === 'ratio-169') targetHeight = (currentWidth / 16) * 9;
        else if (ratioVal === 'ratio-916') targetHeight = (currentWidth / 9) * 16;
        
        // Apply fixed px height
        collageContainer.style.height = `${targetHeight}px`;

        // Use a slight timeout to let render settle (optional but safe)
        requestAnimationFrame(() => {
            html2canvas(collageContainer, {
                useCORS: true,
                scale: 3, // Higher scale for better mobile quality
                backgroundColor: collageContainer.style.backgroundColor || '#ffffff',
                // Temporarily force a wider window width virtual context if strictly needed,
                // but usually locking pixel height is enough.
            }).then(canvas => {
                const link = document.createElement('a');
                link.download = 'collage-' + Date.now() + '.png';
                link.href = canvas.toDataURL('image/png');
                link.click();
                
                // Cleanup
                downloadBtn.innerHTML = originalText;
                collageContainer.classList.remove('capturing');
                collageContainer.style.height = originalHeight; // Remove fixed height
                
            }).catch(err => {
                console.error(err);
                alert("Error saving image.");
                downloadBtn.innerHTML = originalText;
                collageContainer.classList.remove('capturing');
                collageContainer.style.height = originalHeight;
            });
        });
    }

    // Initial Layout Call
    updateCollageLayout();
});
