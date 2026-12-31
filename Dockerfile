FROM triliumnext/trilium:v0.109.0
COPY railway/prepare.mjs railway/start.sh /opt/railway/
CMD ["sh", "/opt/railway/start.sh"]
