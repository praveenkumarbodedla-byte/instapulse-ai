import joblib

# 1. Inspect model_features.pkl (Plain Python List)
features = joblib.load('model_features.pkl')
print("=== 1. MODEL FEATURES (Exact Column Order) ===")
print(f"Total features: {len(features)}")
print(features)

# 2. Inspect tfidf_vectorizer.pkl (Vocabulary & Weights)
tfidf = joblib.load('tfidf_vectorizer.pkl')
print("\n=== 2. TF-IDF TOP 20 LEARNED KEYWORDS ===")
print(tfidf.get_feature_names_out()[:20])

# 3. Inspect base_engagement_model.pkl (XGBoost Settings & Trees)
model = joblib.load('base_engagement_model.pkl')
print("\n=== 3. XGBOOST MODEL DETAILS ===")
print("Model Type:", type(model))
print("Number of Trees:", model.n_estimators)
print("Learning Rate:", model.learning_rate)
print("Max Tree Depth:", model.max_depth)

# Print the actual text rules of the very first decision tree!
print("\n=== FIRST DECISION TREE RULES (Snippet) ===")
print(model.get_booster().get_dump()[0][:600])
