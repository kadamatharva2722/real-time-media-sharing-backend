const tf = require('@tensorflow/tfjs');
require('@tensorflow/tfjs-backend-cpu');
const util = require('util');
const path = require('path');
const { Jimp, intToRGBA } = require('jimp');
const axios = require('axios');
const Module = require('module');

// Polyfill TextEncoder/TextDecoder for Node environments where they might be expected
if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = util.TextEncoder;
}
if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = util.TextDecoder;
}

// Mock @tensorflow/tfjs-node to use the pure JS @tensorflow/tfjs instead.
// This allows us to use face-api.node.js (which has better Node support)
// without needing to install the bulky and often failing native tfjs-node binaries.
const originalRequire = Module.prototype.require;
Module.prototype.require = function(modulePath) {
    if (modulePath === '@tensorflow/tfjs-node') {
        return tf;
    }
    return originalRequire.apply(this, arguments);
};

// Now we can safely require the Node-specific distribution of face-api
const faceapi = require('@vladmandic/face-api/dist/face-api.node.js');

// Set the backend to CPU
tf.setBackend('cpu');

let isModelLoaded = false;

const loadModels = async () => {
    if (isModelLoaded) return;
    const modelPath = path.join(__dirname, '../models/face-api-models');
    await faceapi.nets.tinyFaceDetector.loadFromDisk(modelPath);
    await faceapi.nets.faceLandmark68Net.loadFromDisk(modelPath);
    await faceapi.nets.faceRecognitionNet.loadFromDisk(modelPath);
    isModelLoaded = true;
    console.log('Face models loaded successfully');
};

const imageToTensor = async (imageSource) => {
    let img;
    if (typeof imageSource === 'string') {
        // Fetch image from URL or path
        const response = await axios.get(imageSource, { responseType: 'arraybuffer' });
        img = await Jimp.read(Buffer.from(response.data));
    } else if (Buffer.isBuffer(imageSource)) {
        img = await Jimp.read(imageSource);
    } else {
        throw new Error('Unsupported image source');
    }

    const { width, height } = img.bitmap;
    const buffer = Buffer.alloc(width * height * 3);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x);
            const color = intToRGBA(img.getPixelColor(x, y));
            buffer[idx * 3] = color.r;
            buffer[idx * 3 + 1] = color.g;
            buffer[idx * 3 + 2] = color.b;
        }
    }

    return tf.tensor3d(new Uint8Array(buffer), [height, width, 3]);
};

const getFaceDescriptor = async (imageSource) => {
    await loadModels();
    const tensor = await imageToTensor(imageSource);
    const detection = await faceapi
        .detectSingleFace(tensor, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();
    
    tf.dispose(tensor); // Free memory
    return detection ? Array.from(detection.descriptor) : null;
};

const matchFaces = async (targetImageUrl, memberEmbeddingsMap) => {
    // memberEmbeddingsMap: Map of userId -> array of embedding arrays
    await loadModels();
    const tensor = await imageToTensor(targetImageUrl);
    const detections = await faceapi
        .detectAllFaces(tensor, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptors();
    
    tf.dispose(tensor);

    const matchedUserIds = new Set();
    const labeledFaceDescriptors = [];

    for (const [userId, embeddings] of Object.entries(memberEmbeddingsMap)) {
        if (embeddings.length > 0) {
            const descriptors = embeddings.map(e => new Float32Array(e));
            labeledFaceDescriptors.push(new faceapi.LabeledFaceDescriptors(userId, descriptors));
        }
    }

    if (labeledFaceDescriptors.length === 0) return Array.from(matchedUserIds);

    const faceMatcher = new faceapi.FaceMatcher(labeledFaceDescriptors, 0.6);

    for (const detection of detections) {
        const bestMatch = faceMatcher.findBestMatch(detection.descriptor);
        if (bestMatch.label !== 'unknown') {
            matchedUserIds.add(bestMatch.label);
        }
    }

    return Array.from(matchedUserIds);
};

/**
 * Detects faces in an image and matches them against group members.
 * @param {string|Buffer} imageSource - URL or Buffer of the image
 * @param {Array} members - Array of user objects with faceEmbeddings
 * @returns {Promise<Array|null>} - Array of matched user IDs, or null if NO faces detected (broadcast)
 */
const detectAndMatch = async (imageSource, members) => {
    await loadModels();
    const tensor = await imageToTensor(imageSource);
    const detections = await faceapi
        .detectAllFaces(tensor, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptors();
    
    tf.dispose(tensor);

    // FALLBACK: If no faces detected at all, return null to indicate broadcast to everyone
    if (detections.length === 0) {
        return null;
    }

    const matchedUserIds = new Set();
    const labeledFaceDescriptors = [];

    members.forEach(member => {
        if (member.faceEmbeddings && member.faceEmbeddings.length > 0) {
            const descriptors = member.faceEmbeddings.map(e => new Float32Array(e));
            labeledFaceDescriptors.push(new faceapi.LabeledFaceDescriptors(member._id.toString(), descriptors));
        }
    });

    if (labeledFaceDescriptors.length === 0) {
        // If no members have registered faces, we can't match, 
        // but faces WERE detected, so in theory we should restrict?
        // Let's return empty array to restricted visibility if faces detected but no matches found.
        return []; 
    }

    const faceMatcher = new faceapi.FaceMatcher(labeledFaceDescriptors, 0.6);

    for (const detection of detections) {
        const bestMatch = faceMatcher.findBestMatch(detection.descriptor);
        if (bestMatch.label !== 'unknown') {
            matchedUserIds.add(bestMatch.label);
        }
    }

    return Array.from(matchedUserIds);
};

module.exports = {
    getFaceDescriptor,
    matchFaces,
    detectAndMatch
};
