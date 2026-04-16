import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Chunk d'un document, avec son embedding.
 * Écrit uniquement par le service Python (M6+).
 *
 * Note : on stocke l'embedding comme un array de Number. Pour du vrai
 * vector search, on utiliserait Atlas Vector Search ou un index externe.
 * Pour le PFE, la recherche se fera par comparaison cosine en mémoire
 * (pandas / numpy côté Python).
 */
const documentChunkSchema = new Schema(
  {
    contentItem: {
      type: Schema.Types.ObjectId,
      ref: 'ContentItem',
      required: true,
      index: true,
    },
    chunkIndex: { type: Number, required: true },
    text: { type: String, required: true },
    embedding: { type: [Number], required: true }, // 384-d (MiniLM)
    embeddingDim: { type: Number, default: 384 },
    embeddingModel: { type: String, default: null },
    metadata: {
      pageNumber: { type: Number, default: null },
      sectionTitle: { type: String, default: null },
    },
  },
  { timestamps: true },
);

// Lookup par contentItem (cas principal : "donne-moi tous les chunks de ce doc")
documentChunkSchema.index({ contentItem: 1, chunkIndex: 1 });

const DocumentChunk = mongoose.model('DocumentChunk', documentChunkSchema);

export default DocumentChunk;
