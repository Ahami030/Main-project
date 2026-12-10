import mongoose from "mongoose";

const LineItemSchema = new mongoose.Schema({
  item_number: Number,
  description: String,
  quantity: Number,
  unit: String,
  unit_price: Number,
});

const ChangeLogEntrySchema = new mongoose.Schema({
  index: Number,
  is_new: Boolean,
  changed_fields: [String],
}, { _id: false });

const RFQSchema = new mongoose.Schema({
  USER_ID: String,
  // null / missing = sits at the root of the folder tree (pre-folder RFQs included)
  folderId: { type: String, default: null },
  document_type: String,
  rfq_number: String,
  rfq_date: String,
  due_date: String,
  buyer_company_name: String,
  vendor_company_name: String,
  // staff member named on the quotation ("ข้าพเจ้า ... ในนาม หจก.แพร่สงวนพาณิชย์") — set once by
  // the first staff save in PUT /api/rfq/[id], same rule as Quotation.handledBy
  prepared_by: String,
  line_items: {
    type: [LineItemSchema],
    default: []
  },
  terms_and_conditions: Object,
  version: { type: Number, default: 0 },
  change_log: {
    type: [ChangeLogEntrySchema],
    default: [],
  },
  // staff currently holding this RFQ open on the edit page (claim via /api/rfq/[id]/presence,
  // dropped on leave). away = their tab is hidden. Expiry rules: lib/presence.ts. Warning only.
  editors: {
    type: [new mongoose.Schema({ id: String, name: String, at: Date, away: Boolean }, { _id: false })],
    default: [],
  },
}, {
  collection: "Test_insert",
  timestamps: true
});
// /api/rfq?userId= (admin chat sidebar) and ?rfqNumber= lookups
RFQSchema.index({ USER_ID: 1, createdAt: -1 });
RFQSchema.index({ rfq_number: 1 });

if (mongoose.models.RFQ) {
  delete (mongoose.models as any).RFQ;
}
export default mongoose.model("RFQ", RFQSchema);